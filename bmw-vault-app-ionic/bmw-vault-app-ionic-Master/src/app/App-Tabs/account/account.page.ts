import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { AuthService, User } from '../../Services/auth.service';
import { PersonalInfoService, Profile } from '../../Services/personal-info.service';
import { ToastService } from '../../Services/toast.service';
import { Observable } from 'rxjs';
import { NotificationsService } from 'src/app/Services/notifications.service';

@Component({
  selector: 'app-account',
  templateUrl: './account.page.html',
  styleUrls: ['./account.page.scss'],
  standalone: false
})
export class AccountPage implements OnInit {
  profileForm: FormGroup;
  selectedFile: File | null = null;
  previewUrl: string | null = null;
  qNumber: string = '';
  isLoading = true;
  isUpdating = false;
  currentUser: User | null = null;
  unreadCount$: Observable<number>;


  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private personalInfoService: PersonalInfoService,
    private toastService: ToastService,
    private notificationsService: NotificationsService // Add this line
  ) {
    this.profileForm = this.fb.group({
      firstName: ['', Validators.required],
      lastName: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      phoneNumber: [''],
      q_Number: ['']
    });

    // Initialize the unreadCount$ observable
    this.unreadCount$ = this.notificationsService.unreadCount$;
  }


  ngOnInit() {
    this.loadUserProfile();
     this.notificationsService.getUserNotifications();
  }

  loadUserProfile() {
    this.isLoading = true;
    this.personalInfoService.getProfile().pipe(
      finalize(() => this.isLoading = false)
    ).subscribe({
      next: (profile: Profile) => {
        this.currentUser = {
          id: this.authService.currentUserValue?.id,
          firstName: profile.firstName,
          lastName: profile.lastName,
          email: profile.email,
          phoneNumber: profile.phoneNumber,
          q_Number: profile.qNumber,
          profilePhoto: profile.profilePhoto,
          role: this.authService.currentUserValue?.role,
          token: this.authService.currentUserValue?.token
        };
        
        this.patchFormValues(profile);
        this.qNumber = profile.qNumber || 'Not assigned';
        this.previewUrl = profile.profilePhoto || null;
      },
      error: (err) => {
        console.error('Failed to load user profile:', err);
        this.toastService.showToast('error', 'Failed to load profile data');
      }
    });
  }

  patchFormValues(profile: Profile) {
    this.profileForm.patchValue({
      firstName: profile.firstName,
      lastName: profile.lastName,
      email: profile.email,
      phoneNumber: profile.phoneNumber || '',
      q_Number: profile.qNumber || ''
    });
  }

onFileChange(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files?.length) {
        this.selectedFile = input.files[0];
        
        // Validate file type and size
        const validTypes = ['image/jpeg', 'image/png', 'image/gif'];
        const maxSize = 5 * 1024 * 1024; // 5MB
        
        if (!validTypes.includes(this.selectedFile.type)) {
            this.toastService.showToast('error', 'Only JPG, PNG or GIF images are allowed');
            this.selectedFile = null;
            return;
        }
        
        if (this.selectedFile.size > maxSize) {
            this.toastService.showToast('error', 'Image size must be less than 5MB');
            this.selectedFile = null;
            return;
        }

        // Create preview
        const reader = new FileReader();
        reader.onload = () => {
            this.previewUrl = reader.result as string;
        };
        reader.readAsDataURL(this.selectedFile);
    }
}

onSubmit() {
    if (this.profileForm.invalid || this.isUpdating) return;

    this.isUpdating = true;
    const formData = new FormData();
    const formValues = this.profileForm.value;
    
    // Append all fields in the format the backend expects
    formData.append('FirstName', formValues.firstName);
    formData.append('LastName', formValues.lastName);
    formData.append('Email', formValues.email);
    formData.append('PhoneNumber', formValues.phoneNumber || '');
    formData.append('Q_Number', this.qNumber);

    // Handle file upload properly
    if (this.selectedFile) {
        // Use the exact field name your API expects
        formData.append('ProfilePhoto', this.selectedFile, this.selectedFile.name);
    }

    this.personalInfoService.updateProfile(formData).pipe(
        finalize(() => this.isUpdating = false)
    ).subscribe({
        next: (updatedProfile) => {
            const updatedUser: User = {
                ...this.currentUser!,
                firstName: updatedProfile.firstName,
                lastName: updatedProfile.lastName,
                email: updatedProfile.email,
                phoneNumber: updatedProfile.phoneNumber,
                profilePhoto: updatedProfile.profilePhoto
            };
            
            this.authService.setCurrentUser(updatedUser);
            this.currentUser = updatedUser;
            this.previewUrl = updatedProfile.profilePhoto || null;
            this.toastService.showToast('success', 'Profile updated successfully');
            this.selectedFile = null;
        },
        error: (err) => {
            console.error('Profile update failed:', err);
            if (err.error?.errors) {
                // Handle validation errors
                const errorMessages = [];
                for (const key in err.error.errors) {
                    if (Array.isArray(err.error.errors[key])) {
                        errorMessages.push(...err.error.errors[key]);
                    } else {
                        errorMessages.push(err.error.errors[key]);
                    }
                }
                this.toastService.showToast('error', errorMessages.join(', '));
            } else {
                this.toastService.showToast('error', 'Failed to update profile. Please try again.');
            }
        }
    });
}


  onCancel() {
    if (this.currentUser) {
      this.patchFormValues({
        firstName: this.currentUser.firstName,
        lastName: this.currentUser.lastName,
        email: this.currentUser.email,
        phoneNumber: this.currentUser.phoneNumber || '',
        qNumber: this.currentUser.q_Number || ''
      });
      this.selectedFile = null;
      this.previewUrl = this.currentUser.profilePhoto || null;
    }
  }

  onLogout() {
    this.authService.logout().subscribe({
      next: () => {
        this.toastService.showToast('success', 'Logged out successfully');
        window.location.href = '/Launch-Screen';
      },
      error: (err) => {
        this.toastService.showToast('error', 'Logout failed');
        console.error('Logout error:', err);
      }
    });
  }
}