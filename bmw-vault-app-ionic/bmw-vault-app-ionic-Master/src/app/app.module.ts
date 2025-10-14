import { CUSTOM_ELEMENTS_SCHEMA, NgModule, isDevMode } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { IonicModule, IonicRouteStrategy } from '@ionic/angular';
import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { LaunchScreenComponent } from './Launch-Screen/Launch-Screen.component';

import { CommonModule } from '@angular/common';
import { HTTP_INTERCEPTORS, HttpClientModule } from '@angular/common/http';
import { ToastComponent } from './OLYMPUS UI Library/toast/toast.component';
import { LogInComponent } from './User-Subsystem/Log-In/Log-In.component';
import { OtpAuthComponent } from './User-Subsystem/otp-auth/otp-auth.component';
import { ForgotPasswordComponent } from './User-Subsystem/forgot-password/forgot-password.component';
import { SystemLoaderComponent } from './OLYMPUS UI Library/system-loader/system-loader.component';
import { TabsPage } from './tabs/tabs.page';
import { AuthInterceptor } from './Interceptor/auth.interceptor';
import { VaultPage } from './App-Tabs/vault/vault.page';
import { AssetDetailsComponent } from './App-Tabs/asset-details/asset-details.component';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouteReuseStrategy, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { QrDetailsComponent } from './App-Tabs/qr-details/qr-details.component';
import { SignaturePadComponent } from './signature-pad/signature-pad.component';
import { ServiceWorkerModule } from '@angular/service-worker';


@NgModule({
  declarations: [	
    AppComponent,
    LaunchScreenComponent,
    ToastComponent,
    LogInComponent,
    OtpAuthComponent,
    ForgotPasswordComponent,
    TabsPage,
    QrDetailsComponent,
    
   ],
  imports: [
    BrowserModule, 
    IonicModule.forRoot(), 
    AppRoutingModule,
    FormsModule,
    ReactiveFormsModule,
    CommonModule,
    HttpClientModule,
    RouterLink,
    RouterOutlet,
    RouterLinkActive,
    SystemLoaderComponent,
    ServiceWorkerModule.register('ngsw-worker.js', {
      enabled: !isDevMode(),
      // Register the ServiceWorker as soon as the application is stable
      // or after 30 seconds (whichever comes first).
      registrationStrategy: 'registerWhenStable:30000'
    })
  ],
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    { provide: HTTP_INTERCEPTORS, useClass: AuthInterceptor, multi: true }
  ],
  bootstrap: [AppComponent],
})
export class AppModule {}