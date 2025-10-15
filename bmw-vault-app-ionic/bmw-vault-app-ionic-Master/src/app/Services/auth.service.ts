import { Injectable, Injector } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of, Subject } from 'rxjs';
import { tap, catchError, map, switchMap } from 'rxjs/operators';
import { SignalRService } from './signalr.service';
import { NotificationsService } from './notifications.service';

export interface UserRegistration {
  firstName?: string;
  lastName?: string;
  q_Number?: string;
  email: string;
  password: string;
  confirmPassword: string;
  profilePicturePath?: string;
  role?: string;

}

export interface User {
  id?: string; 
  firstName: string;
  lastName: string;
  q_Number?: string;
  email: string;
  phoneNumber?: string;
  profilePhoto?: string;
  role?: string;
  token?: string;
}

export interface ResetPasswordPayload {
  email: string;
  token: string;
  newPassword: string;
  confirmPassword: string;
}

export interface OnboardingResponse {
  id: string;
  fullName: string;
  idNumber: string;
  gender: string;
  race: string;
  province: string;
  city: string;
  suburb: string;
  streetAddress: string;
  submittedDate: string;
  idPhotoPath?: string;          
  certifiedIdCopyPath?: string;
  proofOfRegistrationPath?: string;
  role?: string;
}

export const DEFAULT_AVATAR = '../../../public/default-profile.png';

@Injectable({
  providedIn: 'root'
})


export class AuthService {
  public apiUrl = 'http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com';
  public currentUserSubject: BehaviorSubject<User | null>;
  public currentUser$: Observable<User | null>;
  public refreshOnboardingSubject = new Subject<void>();
  private signalrService!: SignalRService;
  public refreshOnboarding$ = this.refreshOnboardingSubject.asObservable();

  constructor(private http: HttpClient, private injector: Injector) {
  const userData = localStorage.getItem('currentUser');
  const token = localStorage.getItem('token');
  let user = userData ? JSON.parse(userData) : null;

  if (user && token && !user.token) {
    user.token = token;
  }

  this.currentUserSubject = new BehaviorSubject<User | null>(user);
  this.currentUser$ = this.currentUserSubject.asObservable();
}

private getNotificationsService(): NotificationsService {
  return this.injector.get(NotificationsService);
}


  private getSignalRService(): SignalRService {
    if (!this.signalrService) {
      this.signalrService = this.injector.get(SignalRService);
    }
    return this.signalrService;
  }

  triggerOnboardingRefresh(): void {
    this.refreshOnboardingSubject.next();
  }

  private getAuthHeaders(): { [header: string]: string } {
    const token = this.currentUserValue?.token;
    const headers: { [header: string]: string } = {
      'Content-Type': 'application/json'
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
  }

  register(user: UserRegistration): Observable<any> {
    return this.http.post(`${this.apiUrl}/api/Account/register`, user);
  }

 login(credentials: { email: string; password: string }): Observable<any> {
  return this.http.post(`${this.apiUrl}/api/Account/Login`, credentials).pipe(
    switchMap((response: any) => {
      const signalr = this.getSignalRService();

      if (response.user && response.user.role) {
        const userWithId = {
          ...response.user,
          id: response.user.id || response.user.userId || response.userId,
          role: response.user.role

        };
        this.setCurrentUser(userWithId);

        // ✅ Load notifications for the user
        this.getNotificationsService().loadForCurrentUser();
        this.getNotificationsService().getUserNotifications();

        setTimeout(() => {
          signalr.startConnection().then(() => {
            const userId = this.getCurrentUserId();
            if (userId) {
              signalr.joinGroup(userId);
            }
          });
        }, 0);

        return of(response);

      } else if (response.token) {
        const basicUser: User = { 
          email: credentials.email,
          token: response.token,
          id: response.userId || response.user?.id,
          firstName: '',
          lastName: '',
          role: ''
        };
        this.setCurrentUser(basicUser);

        return this.fetchUserData().pipe(
          tap(fullUser => {
            // ✅ Load notifications for the user
            this.getNotificationsService().loadForCurrentUser();
            this.getNotificationsService().getUserNotifications();

            setTimeout(() => {
              signalr.startConnection().then(() => {
                const userId = this.getCurrentUserId();
                if (userId) {
                  signalr.joinGroup(userId);
                }
              });
            }, 0);
          }),
          map(fullUser => ({ ...response, user: fullUser }))
        );
      }

      return of(response);
    }),
    catchError(err => {
      console.error('Login failed', err);
      this.clearUserData();
      throw err;
    })
  );
}


  resendOtp(email: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/api/Account/resend-otp`, { email }, { headers: this.getAuthHeaders() });
  }

  verifyOtp(email: string, otp: string): Observable<any> {
  return this.http.post(`${this.apiUrl}/api/Account/verify-otp`, { email, otp }).pipe(
    switchMap((response: any) => {
      if (response.user && response.user.role) {
        const userWithId = {
          ...response.user,
          id: response.user.id || response.user.userId || response.userId,
          token: response.token || response.user.token
        };
        this.setCurrentUser(userWithId);

        // ✅ Load notifications for the user
        this.getNotificationsService().loadForCurrentUser();
        this.getNotificationsService().getUserNotifications();

        return of(response);

      } else if (response.token) {
        const currentUser = this.currentUserValue || { email } as User;
        const userWithToken = {
          ...currentUser, 
          token: response.token,
          id: response.userId || response.user?.id || currentUser.id
        };
        this.setCurrentUser(userWithToken);

        return this.fetchUserData().pipe(
          tap(fullUser => {
            // ✅ Load notifications for the user
            this.getNotificationsService().loadForCurrentUser();
            this.getNotificationsService().getUserNotifications();
          }),
          map(fullUser => ({ ...response, user: fullUser }))
        );
      }
      return of(response);
    }),
    tap((response: any) => {
      const token = response.token || response.user?.token;
      if (token) {
        console.log('Token available, starting SignalR connection...');
        const signalr = this.getSignalRService();

        setTimeout(() => {
          signalr.startConnection()
            .then(() => {
              console.log('SignalR connection established after OTP verification');
              const userId = this.getCurrentUserId();
              if (userId) {
                signalr.joinGroup(userId).catch(err => console.error('Failed to join group:', err));
              }
            })
            .catch(err => console.error('Failed to start SignalR after OTP verification:', err));
        }, 0);
      } else {
        console.warn('No token available to start SignalR after OTP verification');
      }
    })
  );
}


  setCurrentUser(user: User): void {
    try {
      // Ensure role is never undefined - default to empty string
      const userWithRole = {
        ...user,
        role: user.role || ''
      };
      localStorage.setItem('currentUser', JSON.stringify(userWithRole));
      this.currentUserSubject.next(userWithRole);
    } catch (e) {
      console.error('Failed to stringify user data', e);
    }
  }

getCurrentUserId(): string {
    const user = this.currentUserValue;
    if (user) {
        // Try to get ID from the user object first
        if (user.id) {
            return user.id;
        }
        // Fallback to email as identifier (not ideal but sometimes necessary)
        if (user.email) {
            return user.email;
        }
    }
    
    // Last resort: try to get from localStorage directly
    try {
        const userData = localStorage.getItem('currentUser');
        if (userData) {
            const parsedUser = JSON.parse(userData);
            return parsedUser?.id || parsedUser?.userId || parsedUser?.email || '';
        }
    } catch (e) {
        console.error('Error parsing user data from localStorage:', e);
    }
    
    return '';
}



  // 🔸 Fetch onboarding details
  getOnboardingDetails(userId: string): Observable<OnboardingResponse> {
    return this.http.get<OnboardingResponse>(`${this.apiUrl}/onboarding/${userId}`, {
      headers: this.getAuthHeaders()
    });
  }
  
  get currentUserValue(): User | null {
    return this.currentUserSubject.value;
  }
  
  resetPassword(data: ResetPasswordPayload): Observable<any> {
    return this.http.post(`${this.apiUrl}/api/Account/reset-password`, data);
  }

  getCurrentUser(): User | null {
    return this.currentUserValue;
  }

  changePassword(data: { currentPassword: string; newPassword: string; confirmNewPassword: string }): Observable<any> {
    return this.http.post(`${this.apiUrl}/api/Account/change-password`, {
      CurrentPassword: data.currentPassword,
      NewPassword: data.newPassword,
      ConfirmNewPassword: data.confirmNewPassword
    }, { headers: this.getAuthHeaders() });
  }

  getUserFirstName(): string {
    const storedUser = this.getStoredUser();
    return storedUser?.firstName || 'User';
  }
  
  get currentAvatar$(): Observable<string> {
    return this.currentUser$.pipe(
      map((u: User | null) => u?.profilePhoto ?? DEFAULT_AVATAR)
    );
  }

  get currentDisplayName$(): Observable<string> {
    return this.currentUser$.pipe(
      map((u: User | null) => {
        if (!u) return 'User';
        const parts = [u.firstName, u.lastName].filter(n => !!n);
        return parts.length ? parts.join(' ') : 'User';
      })
    );
  }

  get currentUserRole$(): Observable<string> {
    return this.currentUser$.pipe(
      map((u: User | null) => u?.role ?? '')
    );
  }

  // New method to get current user role synchronously
  getCurrentUserRole(): string {
    return this.currentUserValue?.role || '';
  }

  private getStoredUser(): User | null {
    try {
      const userData = localStorage.getItem('currentUser');
      return userData ? JSON.parse(userData) : null;
    } catch (e) {
      console.error('Failed to parse user data from localStorage', e);
      this.clearUserData();
      return null;
    }
  }

  isAuthenticated(): boolean {
    return !!this.currentUserValue;
  }

getValidToken(): string | null {
  // First check current user subject
  if (this.currentUserValue?.token) {
    return this.currentUserValue.token;
  }
  
  // Then check localStorage directly
  try {
    const token = localStorage.getItem('token');
    if (token) return token;
    
    // Fallback to parsing user data
    const userData = localStorage.getItem('currentUser');
    if (userData) {
      const parsed = JSON.parse(userData);
      return parsed?.token || null;
    }
  } catch (e) {
    console.error('Error parsing token from localStorage', e);
  }
  
  return null;
}

logout(): Observable<any> {
    const signalrService = this.getSignalRService(); 
    const stopSignalR = () => {
      try {
        signalrService.stopConnection();
      } catch (e) {
        console.error('Error stopping SignalR', e);
      }
    };

    if (this.currentUserValue?.token) {
      return this.http.post(`${this.apiUrl}/api/Account/logout`, {}, { 
        headers: this.getAuthHeaders() 
      }).pipe( 
        tap(() => {
          stopSignalR();
          this.clearUserData();
        }),
        catchError((error) => {
          stopSignalR();
          this.clearUserData();
          return of(null);
        })
      );
    }
    
    stopSignalR();
    this.clearUserData();
    return of(null);
  }

  // Improved method to ensure user has role
  private ensureUserHasRole(): Promise<User> {
    return new Promise((resolve, reject) => {
      const user = this.currentUserValue;
      if (!user) {
        reject(new Error('No user logged in'));
        return;
      }

      if (user.role && user.role.trim() !== '') {
        resolve(user);
        return;
      }

      // If user exists but no role, fetch fresh data
      this.fetchUserData().subscribe({
        next: (updatedUser) => {
          if (!updatedUser.role) {
            console.warn('User role still not available after fetching user data');
          }
          resolve(updatedUser);
        },
        error: (err) => reject(err)
      });
    });
  }

  getCurrentUserWithRole(): Promise<User> {
    return this.ensureUserHasRole();
  }

  clearUserData(): void {
    localStorage.removeItem('currentUser');
    localStorage.removeItem('token');
    this.currentUserSubject.next(null);
  }
 
  getAllOnboardedUsers(): Observable<OnboardingResponse[]> {
    const headers = this.getAuthHeaders();
    return this.http.get<OnboardingResponse[]>(`${this.apiUrl}/api/account/onboard`, {
      headers: headers
    });
  }

refreshUserData(): Observable<User> {
  return this.http.get<{
    id?: string;
    firstName: string;
    lastName: string;
    email: string;
    phoneNumber?: string;
    profilePhoto?: string;
    qNumber?: string;
    role?: string;
  }>(`${this.apiUrl}/api/Profile`, { 
    headers: this.getAuthHeaders() 
  }).pipe(
    map(apiUser => {
      console.log('=== API RESPONSE DEBUG ===');
      console.log('Raw API response:', apiUser);
      
      // First try to get ID from standard location, then fallbacks
      const userId = apiUser.id;
      if (!userId) {
        throw new Error('User ID not found in profile response');
      }

      // Process profile photo URL
      let profilePhoto = apiUser.profilePhoto;
      if (profilePhoto) {
        // Skip URL construction if already absolute or contains placeholder
        if (!profilePhoto.startsWith('http') && 
            !profilePhoto.includes('null') && 
            !profilePhoto.includes('undefined')) {
          
          // Normalize URL construction
          profilePhoto = profilePhoto.startsWith('/') 
            ? `${this.apiUrl}${profilePhoto}`
            : `${this.apiUrl}/${profilePhoto}`;
        }
      } else {
        profilePhoto = DEFAULT_AVATAR;
      }

      const updatedUser: User = {
        id: userId,
        firstName: apiUser.firstName || '',
        lastName: apiUser.lastName || '',
        email: apiUser.email,
        q_Number: apiUser.qNumber,
        profilePhoto: profilePhoto,
        token: this.currentUserValue?.token, // Preserve existing token
        role: apiUser.role || this.currentUserValue?.role || '' // Fallback to existing role
      };

      console.log('Processed user object:', updatedUser);
      return updatedUser;
    }),
    tap(user => {
      // Only update if we got valid data
      if (user.id && user.email) {
        this.setCurrentUser(user);
      }
    }),
    catchError(error => {
      console.error('Profile refresh failed:', {
        status: error.status,
        message: error.message,
        response: error.error
      });
      // Return current user as fallback
      return of(this.currentUserValue || {} as User);
    })
  );
}


  fetchUserData(): Observable<User> {
    return this.refreshUserData();
  }

  // New method to explicitly fetch and ensure role is set
ensureUserRoleIsLoaded(): Observable<User> {
  const currentUser = this.currentUserValue;
  
  if (!currentUser) {
    throw new Error('No user is currently logged in');
  }

  if (currentUser.role && currentUser.role.trim() !== '' && (currentUser.id || currentUser.email)) {
    return of(currentUser);
  }

  console.log('User role or ID missing, fetching user data...');
  return this.fetchUserData();
}

}