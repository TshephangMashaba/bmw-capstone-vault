import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from 'src/app/Services/auth.service';
import { ToastController } from '@ionic/angular'; // Changed from ToastService to ToastController

@Component({
  selector: 'app-otp-auth',
  templateUrl: './otp-auth.component.html',
  styleUrls: ['./otp-auth.component.css'],
  standalone: false
})
export class OtpAuthComponent implements OnInit {
  otp: string = '';
  email: string = '';
  countdown: number = 300; // 5 minutes in seconds
  timerDisplay: string = '05:00';
  private timerInterval: any;

  constructor(
    private authService: AuthService,
    private route: ActivatedRoute,
    private router: Router,
    private toastCtrl: ToastController // Changed to ToastController
  ) {}

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      this.email = params['email'] || localStorage.getItem('email') || '';
    });
  
    this.startCountdown();
  }

  // Consistent toast method
  async showToast(message: string, color: string = 'primary') {
    const toast = await this.toastCtrl.create({
      message,
      duration: 3000,
      color
    });
    await toast.present();
  }

  async onVerifyOtp() {
    if (this.otp.length === 6 && this.email) {
      this.authService.verifyOtp(this.email, this.otp).subscribe({
        next: async (response) => {
          await this.showToast('OTP Verified Successfully!', 'success');
          
          if (response.token) {
            localStorage.setItem('token', response.token);
          }
          
          if (response.user) {
            this.authService.setCurrentUser(response.user);
            this.router.navigate(['/home']);
            // In your login/verify methods:
localStorage.setItem('token', response.token);
          } else {
            this.authService.refreshUserData().subscribe({
              next: (user) => {
                this.authService.setCurrentUser(user);
                this.router.navigate(['/home']);
                // In your login/verify methods:
localStorage.setItem('token', response.token); 
              },
              error: async (err) => {
                console.error('Failed to fetch user data', err);
                this.router.navigate(['/home']);
              }
            });
          }
        },
        error: async (error) => {
          console.error('OTP verification failed', error);
          await this.showToast('Invalid or expired OTP', 'danger');
        }
      });
    } else {
      await this.showToast('Enter a valid 6-digit OTP', 'danger');
    }
  }

  async onResendOtp() {
    if (!this.email) return;

    this.authService.resendOtp(this.email).subscribe({
      next: async () => {
        await this.showToast('OTP resent! Check your email.', 'success');
        // Restart the 5-minute countdown
        this.countdown = 300;
        clearInterval(this.timerInterval);
        this.startCountdown();
      },
      error: async (err) => {
        console.error('Failed to resend OTP', err);
        await this.showToast('Could not resend OTP. Try again later.', 'danger');
      }
    });
  }

  startCountdown() {
    this.updateTimerDisplay();
    this.timerInterval = setInterval(() => {
      if (this.countdown > 0) {
        this.countdown--;
        this.updateTimerDisplay();
      } else {
        clearInterval(this.timerInterval);
        this.showToast('OTP expired. Please request a new one.', 'danger');
      }
    }, 1000);
  }

  updateTimerDisplay() {
    const minutes = Math.floor(this.countdown / 60);
    const seconds = this.countdown % 60;
    this.timerDisplay = `${this.pad(minutes)}:${this.pad(seconds)}`;
  }

  pad(num: number): string {
    return num < 10 ? '0' + num : num.toString();
  }
}