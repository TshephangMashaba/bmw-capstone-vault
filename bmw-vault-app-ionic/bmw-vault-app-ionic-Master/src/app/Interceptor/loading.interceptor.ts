import { Injectable } from '@angular/core';
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor,
  HttpErrorResponse
} from '@angular/common/http';
import { Observable, catchError, finalize, throwError } from 'rxjs';
import { SystemLoaderService } from '../Services/system-loaders.service';
import { ToastService } from '../Services/toast.service';


@Injectable()
export class LoadingInterceptor implements HttpInterceptor {
  private activeRequests = 0;

  constructor(
    private loaderService: SystemLoaderService,
    private toastService: ToastService
  ) {}

  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    // Skip showing loader for specific requests
    if (this.shouldSkipLoader(request)) {
      return next.handle(request);
    }

    this.showLoader();

    return next.handle(request).pipe(
      catchError((error: HttpErrorResponse) => {
        this.handleError(error);
        return throwError(() => error);
      }),
      finalize(() => {
        this.hideLoader();
      })
    );
  }

  private shouldSkipLoader(request: HttpRequest<unknown>): boolean {
    // Add any conditions where you want to skip the loader
    return request.url.includes('no-loader') || 
           request.method === 'GET' && request.url.includes('check-status') ||
           request.headers.has('X-Skip-Loader');
  }

  private showLoader(): void {
    this.activeRequests++;
    if (this.activeRequests === 1) {
      this.loaderService.show();
    }
  }

  private hideLoader(): void {
    this.activeRequests--;
    if (this.activeRequests === 0) {
      this.loaderService.hide();
    }
  }

  private handleError(error: HttpErrorResponse): void {
    let userMessage = 'An error occurred';
    let technicalMessage = error.message;

    if (error.error instanceof ErrorEvent) {
      // Client-side error
      technicalMessage = `Client error: ${error.error.message}`;
      userMessage = 'A client error occurred';
    } else {
      // Server-side error
      technicalMessage = `Server error: ${error.status} - ${error.message}`;
      
      // Customize messages based on status codes
      switch (error.status) {
        case 0:
          userMessage = 'Network error - please check your connection';
          break;
        case 400:
          userMessage = error.error?.message || 'Invalid request';
          break;
        case 401:
          userMessage = 'Please login to continue';
          break;
        case 403:
          userMessage = 'You don\'t have permission for this action';
          break;
        case 404:
          userMessage = 'Requested resource not found';
          break;
        case 500:
          userMessage = error.error?.message || 'Server error occurred';
          break;
      }
    }

    console.error(technicalMessage);
    
  }
}