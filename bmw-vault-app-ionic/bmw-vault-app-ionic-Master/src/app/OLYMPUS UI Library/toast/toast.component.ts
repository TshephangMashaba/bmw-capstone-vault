import { Component, OnInit } from '@angular/core';
import { IonGrid, IonRow } from "@ionic/angular/standalone";
import { ToastService } from 'src/app/Services/toast.service';

@Component({
  selector: 'app-toast',
  templateUrl: './toast.component.html',
  styleUrls: ['./toast.component.css'],
  standalone: false,
})
export class ToastComponent implements OnInit {

 constructor(public toastService: ToastService) {}
  ngOnInit(): void {
    throw new Error('Method not implemented.');
  }

  getIconName(type: string): string {
    const icons = {
      success: 'checkmark-circle',
      error: 'close-circle',
      warning: 'warning'
    };
    return icons[type as keyof typeof icons] || 'information-circle';
  }

  getToastClass(type: string): string {
    const classes = {
      success: 'success-toast',
      error: 'error-toast',
      warning: 'warning-toast'
    };
    return classes[type as keyof typeof classes] || '';
  }
}