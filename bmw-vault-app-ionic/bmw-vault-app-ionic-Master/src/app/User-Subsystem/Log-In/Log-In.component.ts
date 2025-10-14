import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastController } from '@ionic/angular';
import { AuthService } from 'src/app/Services/auth.service';
import { SystemLoaderService } from 'src/app/Services/system-loaders.service';
import { ToastService } from 'src/app/Services/toast.service';

@Component({
  selector: 'app-Log-In',
  templateUrl: './Log-In.component.html',
  styleUrls: ['./Log-In.component.css'],
  standalone: false
})
export class LogInComponent implements OnInit {


  userObj = {
    email: '',
    password: '',
    
  };
 
 
  submitted = false;

  constructor(
    private authService: AuthService, 
    private router: Router, 
     private toastCtrl: ToastController,
    private loaderService: SystemLoaderService
  ) {}
  ngOnInit(): void {
    
  }

  onEmailInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.userObj.email = input?.value || '';
  }

  onPasswordInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.userObj.password = input?.value || '';
  }

    async showToast(message: string, color: string = 'primary') {
    const toast = await this.toastCtrl.create({
      message,
      duration: 3000,
      color
    });
    await toast.present();
  }

  async onLogin(loginForm: any) {
    this.submitted = true;
    
    // Stop if form is invalid
    if (loginForm.invalid) {
      return;
    }

    this.loaderService.show();
    const { email, password } = this.userObj;
    
    this.authService.login({ email, password }).subscribe({
      next: async (response) => {
        localStorage.setItem('email', email);
        this.router.navigate(['/verify-account'], { 
          queryParams: { email: this.userObj.email } 
        });
        await this.showToast('OTP sent to your email.', 'success');
        this.loaderService.hide();
      },
      error: async (err) => {
        console.error('Login failed', err);
        await this.showToast('Login failed. Check your credentials.', 'danger');
        this.loaderService.hide();
      }
    });
  }

    floatingIcons = [
 { name: 'school', left: '10%', duration: '15s', delay: '0s', bottom: '-100px' },
    { name: 'book', left: '20%', duration: '18s', delay: '2s', bottom: '-100px' },
    { name: 'code-slash', left: '30%', duration: '20s', delay: '4s', bottom: '-100px'  },
    { name: 'document-text', left: '40%', duration: '16s', delay: '1s',bottom: '-100px'  },
    { name: 'ribbon', left: '50%', duration: '22s', delay: '3s' ,bottom: '-100px' },
    { name: 'laptop', left: '60%', duration: '19s', delay: '5s', bottom: '-100px'  },
    { name: 'bulb', left: '70%', duration: '17s', delay: '2s', bottom: '-100px'  },
    { name: 'people', left: '80%', duration: '21s', delay: '4s',bottom: '-100px'  },
    { name: 'trophy', left: '90%', duration: '25s', delay: '1s' , bottom: '-100px' },
    // Add more icons for better coverage
    { name: 'rocket', left: '15%', duration: '14s', delay: '6s' ,bottom: '-100px' },
    { name: 'analytics', left: '25%', duration: '19s', delay: '3s',bottom: '-100px'  },
    { name: 'server', left: '35%', duration: '22s', delay: '5s',bottom: '-100px'  },
    { name: 'git-branch', left: '45%', duration: '18s', delay: '2s',bottom: '-100px'  },
    { name: 'terminal', left: '55%', duration: '20s', delay: '4s' ,bottom: '-100px' },
    { name: 'logo-javascript', left: '65%', duration: '16s', delay: '1s' ,bottom: '-100px' },
    { name: 'logo-html5', left: '75%', duration: '24s', delay: '3s',bottom: '-100px'  },
    { name: 'logo-css3', left: '85%', duration: '17s', delay: '5s',bottom: '-100px'  },
    { name: 'logo-nodejs', left: '95%', duration: '21s', delay: '2s',bottom: '-100px'  }
  ];

}