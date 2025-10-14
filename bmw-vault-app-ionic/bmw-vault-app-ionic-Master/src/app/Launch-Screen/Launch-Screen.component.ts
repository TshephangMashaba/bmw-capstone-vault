import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-Launch-Screen',
  templateUrl: './Launch-Screen.component.html',
  styleUrls: ['./Launch-Screen.component.css'],
  standalone: false
})
export class LaunchScreenComponent  {
  
  constructor(private router: Router) {}


   getStarted() {
    // Navigate to your home page or next appropriate page
    this.router.navigate(['/login']);
  }

}
