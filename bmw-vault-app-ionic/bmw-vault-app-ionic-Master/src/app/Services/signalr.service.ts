import { Injectable, Injector } from '@angular/core';
import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel
} from '@microsoft/signalr';
import { AuthService } from './auth.service';
import { NotificationsService } from './notifications.service';
import { BehaviorSubject, Subscription, fromEvent } from 'rxjs';
import { distinctUntilChanged } from 'rxjs/operators';

@Injectable({ providedIn: 'root' })
export class SignalRService {
  private hubConnection!: HubConnection;
  private tokenRefreshSubscription!: Subscription;
  private apiUrl = 'http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com';
  private notificationsService: NotificationsService | null = null;
  private authService: AuthService | null = null;

  public connectionState = new BehaviorSubject<string>('disconnected');

  constructor(private injector: Injector) {
    console.log('SignalRService initialized');
    this.setupTokenRefresh();
    this.setupConnectionRecovery();
  }

  private getNotificationsService(): NotificationsService {
    if (!this.notificationsService) {
      this.notificationsService = this.injector.get(NotificationsService);
    }
    return this.notificationsService;
  }

  private getAuthService(): AuthService {
    if (!this.authService) {
      this.authService = this.injector.get(AuthService);
      console.log('AuthService obtained from injector');
    }
    return this.authService;
  }

  private buildConnection(): void {
    console.log('Building SignalR connection');

    const token = this.getAuthService().getValidToken() || '';
    console.log('Using token for SignalR:', token ? '*****' + token.slice(-5) : 'NO TOKEN');

    this.hubConnection = new HubConnectionBuilder()
      .withUrl(`${this.apiUrl}/notificationHub`, {
        accessTokenFactory: () => token
      })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Information)
      .build();

    console.log('SignalR HubConnection built');
  }

  public startConnection(): Promise<void> {
    console.log('Starting SignalR connection...');
    this.buildConnection();

    const authService = this.getAuthService();
    const userId = authService.getCurrentUserId();

    if (!userId) {
      console.warn('No user ID available to start SignalR connection');
      return Promise.reject('No user ID available');
    }

    const currentState = this.getStateString(this.hubConnection.state);
    if (currentState === 'Connected') {
      console.log('Connection already established');
      return Promise.resolve();
    }

    return this.hubConnection.start()
      .then(() => {
        console.log('SignalR connection established');
        this.connectionState.next('connected');
        this.registerListeners(); // Make sure this runs once per connection
        return this.joinGroup(userId);
      })
      .catch(err => {
        console.error('Error starting SignalR connection:', err);
        this.connectionState.next('disconnected');
        return Promise.reject(err);
      });
  }

  public joinGroup(userId: string): Promise<void> {
    if (!userId) {
      console.warn('No user ID provided for joinGroup');
      return Promise.reject('No user ID provided');
    }

    if (this.hubConnection.state !== HubConnectionState.Connected) {
      console.warn('SignalR connection not established when trying to join group');
      return Promise.reject('SignalR connection not established');
    }

    return this.hubConnection.invoke('JoinNotificationGroup', userId)
      .then(() => console.log(`✅ Successfully joined group for user ${userId}`))
      .catch(err => {
        console.error('❌ Error joining group:', err);
        return Promise.reject(err);
      });
  }

  private registerListeners(): void {
    console.log('Registering SignalR listeners');

    // Handle incoming notifications
    this.hubConnection.on('ReceiveNotification', (notification: any) => {
      console.log('📨 Received notification:', notification);

      this.getNotificationsService().addNotification({
        title: notification.Title || notification.title || 'No Title',
        message: notification.Message || notification.message || 'No Message',
        type: notification.Type || notification.type || 'info',
        timestamp: new Date(notification.Timestamp || notification.timestamp || Date.now())
      });
    });

    // On reconnecting
    this.hubConnection.onreconnecting(error => {
      console.warn('🔄 SignalR reconnecting...', error);
      this.connectionState.next('reconnecting');
    });

    // On full disconnect
    this.hubConnection.onclose(error => {
      console.error('⚠️ SignalR connection closed', error || 'cleanly');
      this.connectionState.next('disconnected');

      const auth = this.getAuthService();
      if (auth.isAuthenticated()) {
        console.log('⏳ Attempting SignalR reconnect...');
        setTimeout(() => {
          this.startConnection()
            .then(() => {
              const userId = auth.getCurrentUserId();
              if (userId) {
                this.joinGroup(userId);
              }
            })
            .catch(err => {
              console.error('❌ SignalR reconnection attempt failed:', err);
            });
        }, 3000);
      } else {
        console.log('🔒 Not authenticated; skipping reconnection.');
      }
    });
  }

  private setupTokenRefresh(): void {
    const authService = this.getAuthService();
    this.tokenRefreshSubscription = authService.currentUser$
      .pipe(distinctUntilChanged())
      .subscribe(user => {
        if (user?.token) {
          console.log('🔑 Token updated. Ready to reconnect if needed.');
        }
      });
  }

  private setupConnectionRecovery(): void {
    fromEvent(document, 'visibilitychange').subscribe(() => {
      if (!document.hidden && this.authService?.isAuthenticated()) {
        console.log('🔁 Tab active. Checking SignalR...');
        this.startConnection().catch(err => console.error('Reconnection failed:', err));
      }
    });

    fromEvent(window, 'online').subscribe(() => {
      if (this.authService?.isAuthenticated()) {
        console.log('🌐 Browser back online. Checking SignalR...');
        this.startConnection().catch(err => console.error('Reconnection failed:', err));
      }
    });
  }

  public stopConnection(): Promise<void> {
    console.log('🛑 Stopping SignalR connection');
    return this.hubConnection.stop()
      .then(() => {
        console.log('✅ SignalR connection stopped');
        this.connectionState.next('disconnected');
      })
      .catch(err => console.error('❌ Error stopping SignalR connection:', err));
  }

  private getStateString(state: HubConnectionState): string {
    switch (state) {
      case HubConnectionState.Connected: return 'Connected';
      case HubConnectionState.Connecting: return 'Connecting';
      case HubConnectionState.Disconnected: return 'Disconnected';
      case HubConnectionState.Reconnecting: return 'Reconnecting';
      default: return 'Unknown';
    }
  }
}
