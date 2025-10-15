// src/app/services/personal-info.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { AuthService } from './auth.service'; // Import AuthService

export interface Profile {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  profilePhoto?: string;
  qNumber?: string;
}

@Injectable({
  providedIn: 'root'
})
export class PersonalInfoService {
  private readonly apiUrl = 'http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com'; // Base API URL
  private readonly baseUrl = `${this.apiUrl}/api/Profile`;

  constructor(
    private http: HttpClient,
    private authService: AuthService // Inject AuthService for headers
  ) {}

  /**
   * Get authentication headers from AuthService
   */
  private getAuthHeaders(): { [header: string]: string } {
    const token = this.authService.currentUserValue?.token;
    const headers: { [header: string]: string } = {
      'Content-Type': 'application/json'
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
  }

  /**
   * GET /api/Profile with proper URL construction for profile photo
   */
  getProfile(): Observable<Profile> {
    return this.http.get<any>(`${this.baseUrl}`, {
      headers: this.getAuthHeaders()
    }).pipe(
      map(response => {
        console.log('PersonalInfoService - Raw API response:', response);
        console.log('PersonalInfoService - Raw profilePhoto:', response.profilePhoto);
        
        let profilePhoto = response.profilePhoto;
        
        // Construct full URL for profile photo if it's a relative path
        if (profilePhoto && !profilePhoto.startsWith('http')) {
          if (profilePhoto.startsWith('/')) {
            profilePhoto = `${this.apiUrl}${profilePhoto}`;
          } else {
            profilePhoto = `${this.apiUrl}/${profilePhoto}`;
          }
          console.log('PersonalInfoService - Constructed profilePhoto URL:', profilePhoto);
        } else if (profilePhoto) {
          console.log('PersonalInfoService - ProfilePhoto is already absolute URL');
        } else {
          console.log('PersonalInfoService - No profilePhoto in response');
        }
        
        const profile: Profile = {
          firstName: response.firstName || '',
          lastName: response.lastName || '',
          email: response.email || '',
          phoneNumber: response.phoneNumber || '',
          profilePhoto: profilePhoto,
          qNumber: response.qNumber || response.q_Number // Handle both possible field names
        };
        
        console.log('PersonalInfoService - Final profile object:', profile);
        return profile;
      }),
      catchError(error => {
        console.error('PersonalInfoService - Error getting profile:', error);
        console.error('PersonalInfoService - Error status:', error.status);
        console.error('PersonalInfoService - Error response:', error.error);
        throw error;
      })
    );
  }

  /**
   * PUT /api/Profile/Update
   * Accepts a FormData containing:
   *   - firstName, lastName, email, phoneNumber, Q_Number
   *   - optionally ProfilePhoto file under the "ProfilePhoto" key
   */
  // personal-info.service.ts
updateProfile(formData: FormData): Observable<Profile> {
    const token = this.authService.currentUserValue?.token;
    const headers: { [header: string]: string } = {};
    
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    // Don't set Content-Type - let browser set it with boundary
    return this.http.put<Profile>(`${this.baseUrl}/Update`, formData, {
        headers: headers
    }).pipe(
        map(response => {
            // Process the response here
            return {
                firstName: response.firstName,
                lastName: response.lastName,
                email: response.email,
                phoneNumber: response.phoneNumber,
                profilePhoto: response.profilePhoto,
                qNumber: response.qNumber || response.qNumber
            };
        }),
        catchError(error => {
            console.error('Update profile error:', error);
            throw error;
        })
    );
}};