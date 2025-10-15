import { Component, OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';

import { addIcons } from 'ionicons';
import { download, arrowBack } from 'ionicons/icons';
import { AuthService } from 'src/app/Services/auth.service';
import { catchError, throwError } from 'rxjs';

interface Asset {
  assetId: number;
  assetName: string;
  assetDescription: string;
  serialNumber: string;
  imagePath: string;
  qrCodeImagePath: string;
  assignedTo: string;
  assignedBy: string;
  assetType: string;
  assetStatus: string;
  createdAt: string;
  assetStatusId: number;
}

interface AssetEvaluation {
  evaluationName: string;
  evaluationDescription: string;
  evaluationDate: string;
  condition: string;
  assetConditionId: number;
}
@Component({
  selector: 'app-qr-details',
  templateUrl: './qr-details.component.html',
  styleUrls: ['./qr-details.component.css'],
  standalone: false,

})


export class QrDetailsComponent implements OnInit {
assetId!: number;
  asset: Asset | null = null;
  evaluations: AssetEvaluation[] = [];
  loading = true;
  error = false;
  errorMessage = '';

constructor(
    private route: ActivatedRoute,
    private http: HttpClient,
    private authService: AuthService,
    private router: Router
  ) {
    addIcons({ download, arrowBack });
  }


ngOnInit() {
    this.route.paramMap.subscribe(params => {
      const idParam = params.get('id');
      if (idParam) {
        this.assetId = +idParam;
        console.log('Extracted asset ID:', this.assetId); // Debug log
        this.loadAssetDetails();
      } else {
        this.handleError('No asset ID provided in route');
      }
    });
  }

loadAssetDetails() {
    this.loading = true;
    this.error = false;
    this.errorMessage = '';
    
    const token = this.authService.getValidToken();
    if (!token) {
      this.handleError('No valid token available');
      return;
    }

    const headers = { 'Authorization': `Bearer ${token}` };
    const baseUrl = 'http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets';

    console.log('Loading asset details for ID:', this.assetId); // Debug log

    // Load asset details
    this.http.get<Asset>(`${baseUrl}/with-details/${this.assetId}`, { headers })
      .pipe(
        catchError(err => {
          console.error('Error loading asset details:', err); // Detailed error log
          this.handleError(`Failed to load asset details: ${err.message}`);
          return throwError(err);
        })
      )
      .subscribe({
        next: (asset) => {
          console.log('Asset details loaded:', asset); // Debug log
          this.asset = asset;
          this.loadEvaluations(headers);
        },
        error: (err) => {
          console.error('Subscription error:', err); // Debug log
          this.handleError(`Failed to load asset details: ${err.message}`);
        }
      });
  }

 loadEvaluations(headers: any) {
    this.http.get<AssetEvaluation[]>(
      `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets/${this.assetId}/evaluations`,
      { headers }
    )
    .pipe(
      catchError(err => {
        console.error('Error loading evaluations:', err);
        return throwError(err);
      })
    )
    .subscribe({
      next: (evaluations) => {
        console.log('Evaluations loaded:', evaluations); // Debug log
        this.evaluations = evaluations;
        this.loading = false;
      },
      error: (err) => {
        console.error('Evaluations load error:', err); // Debug log
        this.evaluations = [];
        this.loading = false;
      }
    });
  }

 handleError(message: string) {
    console.error(message);
    this.error = true;
    this.errorMessage = message;
    this.loading = false;
    
    // Optionally redirect after delay
    setTimeout(() => this.router.navigate(['/assets']), 3000);
  }


  getAssetImageUrl(imagePath: string): string {
    if (!imagePath) return 'assets/default-image.jpg';
    return `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com${imagePath}`;
  }

  handleImageError(event: any) {
    event.target.src = 'assets/default-image.jpg';
  }

  getStatusColor(statusId: number): string {
    const colorMap: Record<number, string> = {
      1: 'success',  // Available
      2: 'warning',  // Checked Out
      3: 'medium',   // Maintenance
      4: 'danger',   // Lost
      5: 'dark'      // Retired
    };
    return colorMap[statusId] || 'primary';
  }

  getConditionColor(conditionId: number): string {
    const conditionMap: Record<number, string> = {
      1: 'success',  // New
      2: 'success',  // Good
      3: 'warning',  // Fair
      4: 'danger',   // Poor
      5: 'danger'    // Broken
    };
    return conditionMap[conditionId] || 'medium';
  }

  downloadQrCode() {
    if (!this.asset?.qrCodeImagePath) return;
    
    const link = document.createElement('a');
    link.href = this.getAssetImageUrl(this.asset.qrCodeImagePath);
    link.download = `asset-${this.asset.assetId}-qr.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}