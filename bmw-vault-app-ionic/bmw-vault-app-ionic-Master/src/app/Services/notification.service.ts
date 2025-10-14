import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { HttpClient } from '@angular/common/http';
import { AuthService } from './auth.service';

export interface Notification {
  id: string;
  title: string;
  message: string;
  timestamp: Date;
  read: boolean;
  icon?: string;
  type?: 'info' | 'warning' | 'success' | 'error';
}

@Injectable({
  providedIn: 'root'
})
export class NotificationsService {
  private readonly API_URL = 'http://localhost:4200/api/notifications'; // 🔁 Replace with actual backend
  private notificationsSubject = new BehaviorSubject<Notification[]>([]);
  private isOpenSubject = new BehaviorSubject<boolean>(false);

 notifications$: Observable<Notification[]> = this.notificationsSubject.asObservable();
  isOpen$: Observable<boolean> = this.isOpenSubject.asObservable();
  unreadCount$: Observable<number> = this.notifications$.pipe(
    map(notifications => notifications.filter(n => !n.read).length)
  );

  constructor(private http: HttpClient, private authService: AuthService) {
    this.loadNotifications(); // Load per-user notifications from localStorage
  }

  // 🔐 Generate localStorage key based on logged-in user
  private get storageKey(): string {
    const userId = this.authService.getCurrentUserId();
    return userId ? `persistedNotifications-${userId}` : 'persistedNotifications-guest';
  }

  private loadNotifications(): void {
    const raw = localStorage.getItem(this.storageKey);
    if (!raw) return;

    try {
      const parsed = JSON.parse(raw);
      const notifications = parsed.map((n: any) => ({
        ...n,
        timestamp: new Date(n.timestamp)
      }));
      this.notificationsSubject.next(notifications);
    } catch (e) {
      console.error('❌ Failed to parse notifications from localStorage', e);
    }
  }

  private saveNotifications(notifications: Notification[]): void {
    localStorage.setItem(this.storageKey, JSON.stringify(notifications));
  }

  toggle(): void {
    this.isOpenSubject.next(!this.isOpenSubject.value);
  }

  open(): void {
    this.isOpenSubject.next(true);
  }

  close(): void {
    this.isOpenSubject.next(false);
  }

  addNotification(notification: Omit<Notification, 'id' | 'read'> & { timestamp?: Date }): void {
    const newNotification: Notification = {
      ...notification,
      id: Math.random().toString(36).substring(2, 9),
      timestamp: notification.timestamp || new Date(),
      read: false
    };

    const updated = [newNotification, ...this.notificationsSubject.value];
    this.notificationsSubject.next(updated);
    this.saveNotifications(updated);
  }

  markAsRead(id: string): void {
    const updated = this.notificationsSubject.value.map(n =>
      n.id === id ? { ...n, read: true } : n
    );
    this.notificationsSubject.next(updated);
    this.saveNotifications(updated);
  }

  markAllAsRead(): void {
    const updated = this.notificationsSubject.value.map(n => ({
      ...n,
      read: true
    }));
    this.notificationsSubject.next(updated);
    this.saveNotifications(updated);
  }

  clearAll(): void {
    this.notificationsSubject.next([]);
    localStorage.removeItem(this.storageKey);
  }

  // ✅ Call this after login to fetch notifications from the API
  getUserNotifications(): void {
    const token = this.authService.getValidToken();

    if (!token) {
      console.warn('⚠️ No token found. Skipping notification fetch.');
      return;
    }

    const headers = {
      Authorization: `Bearer ${token}`
    };

    this.http.get<any[]>(this.API_URL, { headers }).subscribe({
      next: (notifications) => {
        const parsed: Notification[] = notifications.map(n => ({
          id: n.id,
          title: n.title,
          message: n.message,
          timestamp: new Date(n.createdAt),
          read: n.isRead,
          type: n.notificationType?.toLowerCase() || 'info'
        }));

        this.notificationsSubject.next(parsed);
        this.saveNotifications(parsed);
      },
      error: (err) => {
        console.error('❌ Failed to fetch user notifications:', err);
      }
    });
  }

  // ✅ Call this on logout to wipe memory (localStorage remains per user)
  resetOnLogout(): void {
    this.notificationsSubject.next([]);
  }

  // ✅ Call this on login to re-load the current user's local notifications
  loadForCurrentUser(): void {
    this.loadNotifications();
  }
}
