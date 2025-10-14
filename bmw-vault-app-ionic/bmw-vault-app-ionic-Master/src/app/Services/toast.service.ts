import { Injectable } from '@angular/core';

interface Toast {
  message: string;
  type: 'success' | 'error' | 'warning';
  duration?: number;
  id?: number;
}

@Injectable({
  providedIn: 'root'
})
export class ToastService {
  toasts: Toast[] = [];
  private idCounter = 0;

  showToast( type: 'success' | 'error' | 'warning' = 'success',message: string, duration: number = 3000) {
    const toast: Toast = {
      type,
       message,
      duration,
      id: this.idCounter++
    };
    
    this.toasts.push(toast);
    
    if (duration) {
      setTimeout(() => {
        this.remove(toast);
      }, duration);
    }
  }

  remove(toast: Toast) {
    this.toasts = this.toasts.filter(t => t.id !== toast.id);
  }

  clear() {
    this.toasts = [];
  }
}