// auth.guard.ts - Debug Version
import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';
import { AuthService } from '../Services/auth.service';


@Injectable({
  providedIn: 'root'
})
export class AuthGuard implements CanActivate {
  constructor(private authService: AuthService, private router: Router) {}

  canActivate(): boolean {
    console.log('🔍 AuthGuard.canActivate() called');
    
    // Check localStorage directly
    const localStorageUser = localStorage.getItem('currentUser');
    const localStorageToken = localStorage.getItem('token');
    
    console.log('📦 localStorage currentUser:', localStorageUser);
    console.log('📦 localStorage token:', localStorageToken);
    
    // Check AuthService methods
    const currentUser = this.authService.getCurrentUser();
    const isAuthenticated = this.authService.isAuthenticated();
    const validToken = this.authService.getValidToken();
    
    console.log('👤 AuthService.getCurrentUser():', currentUser);
    console.log('✅ AuthService.isAuthenticated():', isAuthenticated);
    console.log('🔑 AuthService.getValidToken():', validToken);
    
    // Check BehaviorSubject value directly
    const currentUserSubjectValue = this.authService.currentUserSubject.value;
    console.log('🎯 currentUserSubject.value:', currentUserSubjectValue);
    
    // More detailed checks
    if (currentUser) {
      console.log('✅ User exists');
      console.log('  - ID:', currentUser.id);
      console.log('  - Email:', currentUser.email);
      console.log('  - Role:', currentUser.role);
      console.log('  - Token:', currentUser.token);
    } else {
      console.log('❌ No current user');
    }
    
    if (validToken) {
      console.log('✅ Valid token exists:', validToken.substring(0, 20) + '...');
    } else {
      console.log('❌ No valid token');
    }
    
    // Decision logic
    const shouldAllow = !!(currentUser && validToken);
    console.log('🚦 Should allow access:', shouldAllow);
    
    if (shouldAllow) {
      console.log('✅ AuthGuard: Access granted');
      return true;
    } else {
      console.log('❌ AuthGuard: Access denied, redirecting to login');
      this.router.navigate(['/login']);
      return false;
    }
  }
}