import { Component, OnInit, OnDestroy } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthService } from 'src/app/Services/auth.service';
import { NotificationsService } from 'src/app/Services/notifications.service';

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
  standalone: false
})
export class HomePage implements OnInit, OnDestroy {
 userName: string = 'User';
  slides = [
    {
      title: 'Capstone Vault',
      description: 'Access premium equipment for your project',
      icon: 'cube',
      category: 'ASSETS',
      bgImage: 'assets/capstone-vault.jpg',
      color: 'rgba(0, 102, 204, 0.8)'
    },
    {
      title: 'Project Day Essentials',
      description: 'Reserve banners, monitors & equipment',
      icon: 'calendar',
      category: 'EVENT GEAR',
      bgImage: '/assets/project-day.jpeg',
      color: 'rgba(233, 30, 99, 0.8)'
    },
    {
      title: 'Free Equipment',
      description: 'Checkout items for your capstone',
      icon: 'cart',
      category: 'SHOPPING',
      bgImage: 'assets/free-equipment.jpg',
      color: 'rgba(76, 175, 80, 0.8)'
    },
    {
      title: 'Student Resources',
      description: 'Laptops, software & more',
      icon: 'school',
      category: 'LEARNING',
      bgImage: 'assets/student-resources.jpg',
      color: 'rgba(156, 39, 176, 0.8)'
    },
    {
      title: 'BMW Technology',
      description: 'Specialized tools and software',
      icon: 'hardware-chip',
      category: 'TECH',
      bgImage: 'assets/bmw-tech.jpg',
      color: 'rgba(255, 152, 0, 0.8)'
    }
  ];

  unreadCount$: Observable<number>;
  currentIndex = 0;
  private autoSlideInterval: any;

    constructor(
    private authService: AuthService,
    private notificationsService: NotificationsService
  ) {
    this.unreadCount$ = this.notificationsService.unreadCount$;
  }

  ngOnInit() {
    this.startAutoSlide();
    this.loadUserName();
    this.notificationsService.getUserNotifications(); // Load notifications
  }



   loadUserName() {
    // Get user's first name from AuthService
    const user = this.authService.getCurrentUser();
    if (user && user.firstName) {
      this.userName = user.firstName;
    } else {
      // Fallback to email or generic name
      this.userName = user?.email?.split('@')[0] || 'Student';
    }
  }


  ngOnDestroy() {
    this.stopAutoSlide();
  }

  startAutoSlide() {
    this.autoSlideInterval = setInterval(() => {
      this.nextSlide();
    }, 3000); // Change slide every 3 seconds
  }

  stopAutoSlide() {
    if (this.autoSlideInterval) {
      clearInterval(this.autoSlideInterval);
    }
  }

  nextSlide() {
    this.currentIndex = (this.currentIndex + 1) % this.slides.length;
    this.resetAutoSlide();
  }

  prevSlide() {
    this.currentIndex = (this.currentIndex - 1 + this.slides.length) % this.slides.length;
    this.resetAutoSlide();
  }

  goToSlide(index: number) {
    this.currentIndex = index;
    this.resetAutoSlide();
  }

  private resetAutoSlide() {
    this.stopAutoSlide();
    this.startAutoSlide();
  }
}