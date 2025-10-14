import { Component, HostListener, OnInit } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthService } from 'src/app/Services/auth.service';
import { NotificationsService, Notification as AppNotification } from 'src/app/Services/notifications.service';
import { SignalRService } from 'src/app/Services/signalr.service';

@Component({
  selector: 'app-notifcation',
  templateUrl: './notifcation.page.html',
  styleUrls: ['./notifcation.page.scss'],
  standalone: false})

  
export class NotifcationPage implements OnInit {

  connectionState = 'Disconnected';
  notifications$: Observable<AppNotification[]>; // Properly typed
  unreadCount$: Observable<number>; // Properly typed

  constructor(
    public notificationsService: NotificationsService,
    private authService: AuthService,
    private signalrService: SignalRService
  ) {
    // Initialize with proper typing
    this.notifications$ = this.notificationsService.notifications$;
    this.unreadCount$ = this.notificationsService.unreadCount$;
  }


  ngOnInit() {
    this.signalrService.connectionState.subscribe(state => {
      this.connectionState = state;
      console.log('Connection state changed:', state);
    });

    this.notificationsService.getUserNotifications();
  }

  @HostListener('document:keydown.escape')
  onEscKey() {
    this.notificationsService.close();
  }

  @HostListener('document:click', ['$event'])
  onClick(event: MouseEvent) {
    const modal = document.querySelector('.notifications-modal');
    if (modal && !modal.contains(event.target as Node)) {
      const isNotificationButton = (event.target as HTMLElement).closest('[data-notification-button]');
      if (!isNotificationButton) {
        this.notificationsService.close();
      }
    }
  }

  testNotification() {
    this.notificationsService.addNotification({
      title: 'Local Test',
      message: 'This is a local test notification',
      type: 'success',
      timestamp: new Date()
    });
  }

  markAsRead(notification: AppNotification) {
    this.notificationsService.markAsRead(notification.id);
  }

  markAllAsRead() {
    this.notificationsService.markAllAsRead();
  }

  clearAll() {
    this.notificationsService.clearAll();
  }

  getNotificationIcon(type: string | undefined): string {
    switch (type) {
      case 'success': return 'checkmark-circle';
      case 'warning': return 'warning';
      case 'error': return 'alert-circle';
      case 'info':
      default: return 'information-circle';
    }
  }

  getNotificationColor(type: string | undefined): string {
    switch (type) {
      case 'success': return '#00cc99';
      case 'warning': return '#ffaa33';
      case 'error': return '#ff3366';
      case 'info':
      default: return '#0066cc';
    }
  }

  formatTimeSince(date: Date): string {
    const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
    
    let interval = Math.floor(seconds / 31536000);
    if (interval >= 1) return `${interval} year${interval === 1 ? '' : 's'} ago`;
    
    interval = Math.floor(seconds / 2592000);
    if (interval >= 1) return `${interval} month${interval === 1 ? '' : 's'} ago`;
    
    interval = Math.floor(seconds / 86400);
    if (interval >= 1) return `${interval} day${interval === 1 ? '' : 's'} ago`;
    
    interval = Math.floor(seconds / 3600);
    if (interval >= 1) return `${interval} hour${interval === 1 ? '' : 's'} ago`;
    
    interval = Math.floor(seconds / 60);
    if (interval >= 1) return `${interval} minute${interval === 1 ? '' : 's'} ago`;
    
    return 'just now';
  }
}

