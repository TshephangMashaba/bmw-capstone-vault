import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { VaultPageRoutingModule } from './vault-routing.module';
import { VaultPage } from './vault.page';
import { HttpClientModule } from '@angular/common/http';  // Corrected import
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AssetDetailsComponent } from '../asset-details/asset-details.component';
import { SystemLoaderComponent } from 'src/app/OLYMPUS UI Library/system-loader/system-loader.component';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    VaultPageRoutingModule,
    FormsModule,
    ReactiveFormsModule,
    HttpClientModule,  // Added HttpClientModule
    RouterLink,
    RouterOutlet,
    RouterLinkActive,
        SystemLoaderComponent,
  ],
  declarations: [VaultPage, AssetDetailsComponent]
})
export class VaultPageModule {}
