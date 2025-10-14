import { Component, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { SystemLoaderService } from 'src/app/Services/system-loaders.service';

@Component({
  selector: 'app-system-loader',
  templateUrl: './system-loader.component.html',
  styleUrls: ['./system-loader.component.css'],
  standalone: true,
})
export class SystemLoaderComponent implements OnInit {
 isLoading = false;
  private loadingSubscription!: Subscription;

  constructor(private loaderService: SystemLoaderService) {}

  ngOnInit() {
    this.loadingSubscription = this.loaderService.isLoading$.subscribe(
      (loading) => this.isLoading = loading
    );
  }

  ngOnDestroy() {
    if (this.loadingSubscription) {
      this.loadingSubscription.unsubscribe();
    }
  }
}