import { Component, OnInit, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { ModalController, ToastController, LoadingController, NavController, AlertController } from '@ionic/angular';
import { BarcodeScanner } from '@capacitor-community/barcode-scanner';
import { AuthService } from 'src/app/Services/auth.service';
import { filter, Observable, Subscription, take } from 'rxjs';
import { ViewWillEnter } from '@ionic/angular';
import * as QRCode from 'qrcode';
import { Capacitor } from '@capacitor/core';
import { BrowserMultiFormatReader, Result } from '@zxing/library';
import { Router } from '@angular/router';
import { NotificationsService } from 'src/app/Services/notifications.service';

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
  assetUrl: string;
  assetTypeId?: number;
  assetStatusId?: number;
  imageFile?: File;
  assignedToId?: string | null;
  assignedDate?: string;
  lastModifiedById?: string;
  lastModifiedDate?: string;
  statusHistory?: StatusHistory[];
}

interface StatusHistory {
  statusName: string;
  changedByName: string;
  changedDate: string;
}

// Add to your existing interfaces
interface AssetReturnRequest {
  assetReturnRequestId: number;
  assetId: number;
  requestedById: string;
  assignedToId: string;
  requestDate: string;
  dueDate?: string;
  reason: string;
  status: string;
  adminSignOffDate?: string;
  adminSignOffById?: string;
  studentSignOffDate?: string;
  studentSignOffById?: string;
  completedDate?: string;
  notes: string;
  asset?: Asset;
  requestedBy?: User;
  assignedTo?: User;
  adminSignOffBy?: User;
  studentSignOffBy?: User;
   evaluations?: AssetReturnEvaluation[];
}

interface AssetReturnEvaluation {
  assetReturnEvaluationId: number;
  assetReturnRequestId: number;
  assetConditionId: number;
  evaluationNotes: string;
  imagePath?: string;
  evaluationDate: string;
  evaluatedById: string;
  assetCondition?: AssetCondition;
  evaluatedBy?: User;
  conditionName?: string;
}

interface CreateReturnRequestDto {
  assetId: number;
  reason: string;
  dueDate?: string;
}

interface SignOffDto {
  notes: string;
}

interface ReturnEvaluationDto {
  assetConditionId: number;
  evaluationNotes: string;
  imageFile?: File;
}

interface ReturnRequestResponse {
  assetReturnRequestId: number;
  assetId: number;
  assetName: string;
  assetSerialNumber: string;
  requestedBy: string;
  assignedTo: string;
  requestDate: string;
  dueDate?: string;
  reason: string;
  status: string;
  hasAdminSignOff: boolean;
  hasStudentSignOff: boolean;
  adminSignOffBy?: string;
  studentSignOffBy?: string;
  adminSignOffDate?: string;
  studentSignOffDate?: string;
  completedDate?: string;
  notes: string;
  evaluations?: ReturnEvaluationResponse[];
}

interface ReturnEvaluationResponse {
  assetReturnEvaluationId: number;
  conditionName: string;
  evaluationNotes: string;
  imagePath?: string;
  evaluationDate: string;
  evaluatedBy: string;
}

interface AssetDetail extends Asset {
  assignedToEmail?: string;
  assignedByEmail?: string;
  assignedDate?: string;
  statusHistory?: StatusHistory[];
}

interface StatusHistory {
  statusName: string;
  changedByName: string;
  changedDate: string;
}


interface NewAsset {
  assetName: string;
  assetDescription: string;
  serialNumber: string;
  assetTypeId: number;
  assetStatusId: number;
  assignedToId: string | null;
  imageFile: File | null;
}

interface NewEvaluation {
  evaluationName: string;
  evaluationDescription: string;
  assetConditionId: number;
  assetId: number;
}

interface AssetType {
  assetTypeID: number;
  assetTypeName: string;
}

interface AssetStatus {
  assetStatusId: number;
  statusName: string;
}

interface AssetCondition {
  assetConditionId: number;
  conditionName: string;
}

interface Student {
  userId: string;
  fullName: string;
  email: string;
}

interface User {
  id?: string;
  firstName: string;
  lastName: string;
  email: string;
  role?: string;
}


interface AssetStats {
  total: number;
  available: number;
  checkedOut: number; 
  maintenance: number;
  lost: number;
  retired: number;
}

@Component({
  selector: 'app-assets',
  templateUrl: './assets.page.html',
  styleUrls: ['./assets.page.scss'],
  standalone: false
})
export class AssetsPage implements OnInit, OnDestroy, ViewWillEnter {
@ViewChild('videoElement') videoElement!: ElementRef<HTMLVideoElement>;
codeReader: BrowserMultiFormatReader | null = null;
scannerControls: { stop: () => void } | null = null;
availableCameras: MediaDeviceInfo[] = [];
selectedCameraId: string | null = null;
isLoadingCamera = false;
cameraError: string | null = null;
 unreadCount$: Observable<number>;
  assets: Asset[] = [];
  assetTypes: AssetType[] = [];
  assetStatuses: AssetStatus[] = [];
  assetConditions: AssetCondition[] = [];

searchTerm: string = '';
filteredAssets: Asset[] = [];
isSearching: boolean = false;
qrCodeImage: string | null = null;
assetLink: string = '';
showQrModal = false;
isScanning = false;
flashOn = false;
scannerContainer: any;
showReturnDetailsModal = false;
selectedReturnRequest: AssetReturnRequest | null = null;
// Add to your component properties
showReturnModal = false;
showReturnRequestModal = false;
showReturnEvaluationModal = false;
showSignatureModal = false;
signatureType: 'student' | 'admin' = 'student';
currentReturnRequest: AssetReturnRequest | null = null;
returnRequests: AssetReturnRequest[] = [];
selectedReturnEvaluationImage: string | ArrayBuffer | null = null;
returnEvaluationImageFile: File | null = null;
newReturnRequest: CreateReturnRequestDto = {
  assetId: 0,
  reason: '',
  dueDate: undefined
};

assetReturnRequests: AssetReturnRequest[] = [];
newReturnEvaluation: ReturnEvaluationDto = {
  assetConditionId: 1,
  evaluationNotes: ''
};
signatureDataUrl: string | null = null;
stats: AssetStats = {
  total: 0,
  available: 0,
  checkedOut: 0,
  maintenance: 0,
  lost: 0,
  retired: 0
};

  selectedAsset: Asset = {
    assetId: 0,
    assetName: '',
    assetDescription: '',
    serialNumber: '',
    imagePath: '',
    qrCodeImagePath: '',
    assignedTo: '',
    assignedBy: '',
    assetType: '',
    assetStatus: '',
    createdAt: '',
    assetUrl: '',
    assetTypeId: 1,
    assetStatusId: 1,
    assignedToId: null
  };

  newAsset: NewAsset = {
    assetName: '',
    assetDescription: '',
    serialNumber: '',
    assetTypeId: 1,
    assetStatusId: 1,
    assignedToId: null,
    imageFile: null
  };

  showEvaluateModal = false;
  newEvaluation: NewEvaluation = {
    evaluationName: '',
    evaluationDescription: '',
    assetConditionId: 1,
    assetId: 0
  };

  selectedImage: string | ArrayBuffer | null = null;
  showCreateModal = false;
  showDetailsModal = false;
  evaluations: any[] = [];
  students: Student[] = [];
  showAssignModal = false;
  showDeleteModal = false;
  showEditModal = false;
  editAssetImage: string | ArrayBuffer | null = null;
  evaluationImageFile: File | null = null;

   private userSubscription: Subscription | null = null;
  currentUser: any = null;
  currentToken: string | null = null;
  isAdmin = false;
  userCapstoneGroupId: string | null = null;
returnRequestFilter: string = 'all';
  constructor(
    private http: HttpClient,
    private toastCtrl: ToastController,
    private loadingCtrl: LoadingController,
    private authService: AuthService,
    private navCtrl: NavController,
    private alertController: AlertController,
    private router: Router,
    private notificationsService: NotificationsService
  ) { 
     this.unreadCount$ = this.notificationsService.unreadCount$;
  }


async ngOnInit() {
  // First load any existing token
  this.currentToken = this.authService.getValidToken();
  
  // Then wait for authentication if needed
  if (!this.currentToken) {
    await this.waitForAuthentication();
  }
  
  // Now setup subscription and load data
  this.setupUserSubscription();
  await this.loadUserData();
  
  if (this.currentToken) {
    await this.loadInitialData();
    await this.loadAssets();
       this.notificationsService.getUserNotifications();
  }

  // In ngOnInit, after loading assets
if (this.selectedAsset) {
  await this.loadReturnRequests();
}
}

private async waitForAuthentication(): Promise<void> {
  return new Promise((resolve) => {
    // If we already have a token, resolve immediately
    if (this.authService.getValidToken()) {
      resolve();
      return;
    }

    // Otherwise, wait for the user observable to emit a valid user
    const subscription = this.authService.currentUser$.subscribe({
      next: (user) => {
        if (user && this.authService.getValidToken()) {
          subscription.unsubscribe();
          resolve();
        }
      },
      error: (error) => {
        console.error('Authentication error:', error);
        subscription.unsubscribe();
        resolve(); // Resolve anyway to continue execution
      }
    });

    // Add a timeout to prevent infinite waiting
    setTimeout(() => {
      subscription.unsubscribe();
      resolve();
    }, 5000); // 5 second timeout
  });
}


async ionViewWillEnter() {
  // Check if we have authentication
  if (!this.currentToken) {
    await this.waitForAuthentication();
    await this.loadUserData();
  }
  
  // Only refresh if we have a token
  if (this.currentToken) {
    if (this.assets.length === 0) {
      await this.refreshAllData();
    }
  } else {
    this.showToast('Authentication required. Please log in again.', 'danger');
  }
}


private async refreshAllData() {
  const loading = await this.loadingCtrl.create({
    message: 'Refreshing data...'
  });

  try {
    // First ensure we have authentication
    if (!this.authService.getValidToken()) {
      // Try to refresh user data
      await this.authService.refreshUserData().toPromise();
    }
    
    // Check if we have a valid token now
    this.currentToken = this.authService.getValidToken();
    if (!this.currentToken) {
      throw new Error('No authentication token available');
    }

    // Update user data
    await this.loadUserData();
    
    // Load other data
    await this.loadInitialData();
    await this.loadAssets();
  } catch (error) {
    console.error('Refresh error:', error);
    this.showToast('Failed to refresh data. Please try logging in again.', 'danger');
  } finally {
    await loading.dismiss();
  }
}



  ngOnDestroy() {
    this.cleanupUserSubscription();
     this.stopScanner();
  }

  
private async loadUserData() {
  try {
    this.currentUser = this.authService.getCurrentUser();
    this.currentToken = this.authService.getValidToken();
    this.isAdmin = this.authService.getCurrentUserRole() === 'Admin';
    
    console.log('User data loaded:', {
      hasUser: !!this.currentUser,
      hasToken: !!this.currentToken,
      isAdmin: this.isAdmin
    });
  } catch (error) {
    console.error('Error loading user data:', error);
    this.currentUser = null;
    this.currentToken = null;
    this.isAdmin = false;
  }
}

private setupUserSubscription(): void {
  this.userSubscription = this.authService.currentUser$.subscribe({
    next: async (user) => {
      const previousToken = this.currentToken;
      
      this.currentUser = user;
      this.currentToken = this.authService.getValidToken();
      this.isAdmin = this.authService.getCurrentUserRole() === 'Admin';
      
      console.log('User data updated:', { user, isAdmin: this.isAdmin });
      
      // If we got a new token and didn't have one before, load data
      if (this.currentToken && !previousToken) {
        try {
          await this.loadInitialData();
          await this.loadAssets();
        } catch (error) {
          console.error('Error loading data after token update:', error);
        }
      }
    },
    error: (err) => {
      console.error('Error in user subscription:', err);
      this.showToast('Error loading user data', 'danger');
    }
  });
}


  private cleanupUserSubscription(): void {
    if (this.userSubscription) {
      this.userSubscription.unsubscribe();
      this.userSubscription = null;
    }
  }


    private async getCurrentCapstoneGroupId(): Promise<string | null> {
    try {
      const response = await this.http.get<string>(
        `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/project-day-assets/current-group`,
        { headers: this.getHeaders() }
      ).toPromise();
      return response || null;
    } catch (error) {
      console.error('Error fetching capstone group ID:', error);
      return null;
    }
  }

  private getHeaders() {
    const token = this.authService.getValidToken();
    return new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });
  }

get isAuthenticated(): boolean {
  return !!(this.currentUser && this.currentToken);
}

 
async loadInitialData() {
  const loading = await this.loadingCtrl.create({
    message: 'Loading data...'
  });
  await loading.present();

  try {
    const headers = this.getHeaders();

    // Load asset statuses first
    const statusesResponse: any = await this.http.get(
      `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets/statuses`, { headers }
    ).toPromise();
    this.assetStatuses = statusesResponse;

    // Then load other data...
    const typesResponse: any = await this.http.get(
      `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets/types`, { headers }
    ).toPromise();
    this.assetTypes = typesResponse;

    const conditionsResponse: any = await this.http.get(
      `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets/conditions`, { headers }
    ).toPromise();
    this.assetConditions = conditionsResponse;

    return true; // Indicate successful loading
  } catch (error) {
    console.error('Error loading initial data:', error);
    this.showToast('Failed to load initial data', 'danger');
    return false;
  } finally {
    await loading.dismiss();
  }
}


async loadAssets() {
  try {
    if (!this.currentToken) {
      throw new Error('No authentication token available');
    }

    // Students use the my-assets endpoint, admins use the regular endpoint
    const endpoint = this.isAdmin ? 
      'http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets' : 
      'http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets/my-assets';

    const response: any = await this.http.get(
      endpoint,
      { headers: { 'Authorization': `Bearer ${this.currentToken}` } }
    ).toPromise();
    
    this.assets = response;
    this.filteredAssets = [...this.assets];
    
    // Only calculate stats for admin
    if (this.isAdmin) {
      this.calculateStats();
    }
  } catch (error) {
    console.error('Error loading assets:', error);
    const errorMessage = this.isAdmin ? 
      'Failed to load assets' : 
      'Failed to load your assigned assets';
    this.showToast(errorMessage, 'danger');
  }
}



calculateStats() {
  if (!this.isAdmin) return;

  this.stats = {
    total: this.assets.length,
    available: 0,
    checkedOut: 0,
    maintenance: 0,
    lost: 0,
    retired: 0
  };

  this.assets.forEach(asset => {
    switch(asset.assetStatusId) {
      case 1: this.stats.available++; break;
      case 2: this.stats.checkedOut++; break;
      case 3: this.stats.maintenance++; break;
      case 4: this.stats.lost++; break;
      case 5: this.stats.retired++; break;
    }
  });


  // Single pass through assets
  this.assets.forEach(asset => {
    switch(asset.assetStatusId) {
      case 1: this.stats.available++; break;
      case 2: this.stats.checkedOut++; break;
      case 3: this.stats.maintenance++; break;
      case 4: this.stats.lost++; break;
      case 5: this.stats.retired++; break;
    }
  });
}

getStatusName(statusId: number | undefined): string {
  const statusMap: Record<number, string> = {
    1: 'Available',
    2: 'Checked Out',
    3: 'Maintenance',
    4: 'Lost',
    5: 'Retired'
  };
  return statusMap[statusId ?? 0] ?? 'Unknown';
}

getStatusColor(statusId: number | undefined): string {
  const colorMap: Record<number, string> = {
    1: 'success',
    2: 'warning',
    3: 'medium',
    4: 'danger',
    5: 'dark'
  };
  return colorMap[statusId ?? 0] ?? 'primary';
}

  onImageSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      this.newAsset.imageFile = file;
      
      const reader = new FileReader();
      reader.onload = () => {
        this.selectedImage = reader.result;
      };
      reader.readAsDataURL(file);
    }
  }

async createAsset() {
  const loading = await this.loadingCtrl.create({
    message: 'Creating asset...'
  });
  await loading.present();

  const formData = new FormData();
  formData.append('assetName', this.newAsset.assetName);
  formData.append('assetDescription', this.newAsset.assetDescription);
  formData.append('serialNumber', this.newAsset.serialNumber);
  formData.append('assetTypeId', this.newAsset.assetTypeId.toString());
  formData.append('assetStatusId', this.newAsset.assetStatusId.toString());
  
  if (this.newAsset.assignedToId !== null) {
    formData.append('assignedToId', this.newAsset.assignedToId);
  }
  
  if (this.newAsset.imageFile) {
    formData.append('imageFile', this.newAsset.imageFile);
  }

  try {
    // First create the asset
    const createdAsset: any = await this.http.post(
      `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets`, 
      formData,
      { headers: { 'Authorization': `Bearer ${this.currentToken}` } }
    ).toPromise();
    
    // Generate and store QR code
    await this.generateAndStoreQrCode(createdAsset.assetId);
    
    this.showCreateModal = false;
    this.resetNewAsset();
    await this.loadAssets();
    this.showToast('Asset created successfully', 'success');
  } catch (error) {
    this.showToast('Failed to create asset', 'danger');
  } finally {
    await loading.dismiss();
  }
}


async regenerateQrCode() {
  if (!this.selectedAsset) return;
  
  const loading = await this.loadingCtrl.create({
    message: 'Regenerating QR code...'
  });
  await loading.present();

  try {
    const qrPath = await this.generateAndStoreQrCode(this.selectedAsset.assetId);
    this.selectedAsset.qrCodeImagePath = qrPath;
    await this.loadQrCode(this.selectedAsset.assetId);
    this.showToast('QR code regenerated', 'success');
  } catch (error) {
    this.showToast('Failed to regenerate QR code', 'danger');
  } finally {
    await loading.dismiss();
  }
}
  resetNewAsset() {
    this.newAsset = {
      assetName: '',
      assetDescription: '',
      serialNumber: '',
      assetTypeId: 1,
      assetStatusId: 1,
      assignedToId: null,
      imageFile: null
    };
    this.selectedImage = null;
  }async openAssetDetails(asset: Asset) {
  // Make sure scanner is closed
  await this.stopScanner();

  const loading = await this.loadingCtrl.create({
    message: 'Loading asset details...'
  });
  await loading.present();

  try {
    // Load full asset details including IDs
    const fullAssetDetails = await this.loadAssetDetails(asset.assetId);
    this.selectedAsset = {
      ...this.selectedAsset,
      ...fullAssetDetails
    };
    
    await this.loadAssetEvaluations(asset.assetId);
    
    // Load return requests for THIS asset only
    await this.loadAssetReturnRequests(asset.assetId);
    
    // Generate and store QR code if it doesn't exist
    if (!asset.qrCodeImagePath) {
      try {
        const qrPath = await this.generateAndStoreQrCode(asset.assetId);
        this.selectedAsset.qrCodeImagePath = qrPath;
      } catch (error) {
        console.error('Error handling QR code:', error);
      }
    }
    
    // Load QR code for display
    await this.loadQrCode(asset.assetId);
    
    this.showDetailsModal = true;
    this.showQrModal = false; // Ensure scanner modal is closed
  } catch (error) {
    console.error('Error opening asset details:', error);
    this.showToast('Failed to load asset details', 'danger');
  } finally {
    await loading.dismiss();
  }
}

async loadAssetReturnRequests(assetId: number) {
  try {
    const response: any = await this.http.get(
      `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/AssetReturn/asset/${assetId}`,
      { headers: { 'Authorization': `Bearer ${this.currentToken}` } }
    ).toPromise();
    
    this.assetReturnRequests = response;
  } catch (error) {
    console.error('Error loading asset return requests:', error);
    this.assetReturnRequests = [];
  }
}

async loadAssetDetails(assetId: number): Promise<AssetDetail> {
  try {
    const response: any = await this.http.get(
      `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets/with-details/${assetId}`,
      { headers: { 'Authorization': `Bearer ${this.currentToken}` } }
    ).toPromise();
    
    console.log('Raw asset details response:', response);
    
    // Map status name to status ID if not provided
    if (response && !response.assetStatusId && response.assetStatus) {
      const matchingStatus = this.assetStatuses.find(s => 
        s.statusName.toLowerCase() === response.assetStatus.toLowerCase()
      );
      if (matchingStatus) {
        response.assetStatusId = matchingStatus.assetStatusId;
        console.log('Mapped status:', response.assetStatus, 'to ID:', response.assetStatusId);
      }
    }
    
    return response;
  } catch (error) {
    console.error('Error loading asset details:', error);
    throw error;
  }
}

async updateAssetStatus(assetId: number, statusId: number) {
  const loading = await this.loadingCtrl.create({
    message: 'Updating status...'
  });
  await loading.present();

  try {
    await this.http.put(
      `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets/update-status/${assetId}`,
      { assetStatusId: statusId },
      { headers: { 'Authorization': `Bearer ${this.currentToken}` } }
    ).toPromise();
    
    this.showToast('Status updated successfully', 'success');
    await this.loadAssets();
  } catch (error) {
    this.showToast('Failed to update status', 'danger');
  } finally {
    await loading.dismiss();
  }
}


  getAssetImageUrl(imagePath: string): string {
    if (!imagePath) return 'assets/default-image.jpg';
    return `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com${imagePath}`;
  }

  handleImageError(event: any) {
    event.target.src = 'assets/default-image.jpg';
  }

async loadQrCode(assetId: number) {
  try {
    // First try to use the stored QR code
    if (this.selectedAsset?.qrCodeImagePath) {
      this.qrCodeImage = `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com${this.selectedAsset.qrCodeImagePath}`;
    } else {
      // Fallback to generating a fresh one
      const assetLink = `${window.location.origin}/assets/${assetId}`;
      this.qrCodeImage = await QRCode.toDataURL(assetLink, {
        errorCorrectionLevel: 'H',
        margin: 1,
        width: 200
      });
    }
  } catch (error) {
    console.error('Error loading QR code:', error);
    this.qrCodeImage = null;
  }
}


async downloadQrCode() {
  if (!this.qrCodeImage) return;
  
  const link = document.createElement('a');
  link.href = this.qrCodeImage;
  link.download = `asset-${this.selectedAsset.assetId}-qrcode.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

async openQrScanner() {
  // Check camera permissions first
  const hasPermission = await this.checkCameraPermissions();
  if (!hasPermission) {
    this.showToast('Camera permission denied', 'danger');
    return;
  }

  this.showQrModal = true;
  this.isLoadingCamera = true;
  this.cameraError = null;
  
  try {
    // Initialize the scanner
    this.codeReader = new BrowserMultiFormatReader();
    
    // Get available cameras
    this.availableCameras = await this.codeReader.listVideoInputDevices();
    
    if (this.availableCameras.length === 0) {
      throw new Error('No cameras found');
    }
    
    // Use first camera by default
    this.selectedCameraId = this.availableCameras[0].deviceId;
    
    // Start scanning
    await this.startScanner();
  } catch (error) {
    console.error('Scanner initialization error:', error);
    this.cameraError = 'Could not access camera. Please ensure you have granted camera permissions.';
    this.isLoadingCamera = false;
    this.showQrModal = false;
  }
}

async checkCameraPermissions(): Promise<boolean> {
  try {
    // For web browsers
    if (Capacitor.getPlatform() === 'web') {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach(track => track.stop());
      return true;
    }
    // For native devices
    const status = await BarcodeScanner.checkPermission({ force: true });
    return !!status.granted;
  } catch (error) {
    console.error('Permission check error:', error);
    return false;
  }
}

async startScanner() {
  if (!this.codeReader || !this.selectedCameraId || !this.videoElement?.nativeElement) {
    return;
  }

  try {
    this.isLoadingCamera = true;
    
    // Clear any previous video stream
    if (this.videoElement.nativeElement.srcObject) {
      const stream = this.videoElement.nativeElement.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
    }

    // Start the scanner and wrap the controls in our expected interface
    const controls = this.codeReader.decodeFromVideoDevice(
      this.selectedCameraId,
      this.videoElement.nativeElement,
      (result: Result | undefined, error: Error | undefined) => {
        if (result) {
          this.handleScanResult(result.getText());
        }
        if (error && !error.message.includes('No result found')) {
          console.log('Scan error:', error);
        }
      }
    );

    // Create our own controls object with the stop method
    this.scannerControls = {
      stop: () => {
        this.codeReader?.reset();
        if (this.videoElement?.nativeElement?.srcObject) {
          const stream = this.videoElement.nativeElement.srcObject as MediaStream;
          stream.getTracks().forEach(track => track.stop());
          this.videoElement.nativeElement.srcObject = null;
        }
      }
    };

    await this.videoElement.nativeElement.play();
    this.isScanning = true;
    this.isLoadingCamera = false;
  } catch (error) {
    console.error('Scanner start error:', error);
    this.cameraError = 'Failed to start scanner';
    this.isLoadingCamera = false;
    this.scannerControls = null;
  }
}


async switchCamera() {
  if (!this.codeReader || !this.selectedCameraId) return;
  
  // Stop current scanner
  if (this.scannerControls) {
    this.scannerControls.stop();
    this.scannerControls = null;
  }
  
  // Start with new camera
  await this.startScanner();
}


async handleScannedAsset(assetId: number) {
  const loading = await this.loadingCtrl.create({
    message: 'Loading asset...'
  });
  await loading.present();

  try {
    const asset: any = await this.http.get(
      `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets/${assetId}`,
      { headers: { 'Authorization': `Bearer ${this.currentToken}` } }
    ).toPromise();
    
    this.openAssetDetails(asset);
  } catch (error) {
    this.showToast('Asset not found', 'danger');
  } finally {
    await loading.dismiss();
  }
}


extractAssetIdFromUrl(url: string): number | null {
  try {
    // Handle both http:// and https:// URLs
    const urlObj = new URL(url);
    const pathParts = urlObj.pathname.split('/');
    
    // Find the 'assets' segment and get the next part
    const assetsIndex = pathParts.findIndex(part => part.toLowerCase() === 'assets');
    if (assetsIndex !== -1 && assetsIndex < pathParts.length - 1) {
      const id = parseInt(pathParts[assetsIndex + 1], 10);
      return isNaN(id) ? null : id;
    }
    
    // Fallback to regex if URL parsing fails
    const match = url.match(/assets\/(\d+)/i);
    return match ? parseInt(match[1], 10) : null;
  } catch (e) {
    console.error('Error parsing URL:', e);
    return null;
  }
}


async stopScanner() {
  try {
    if (this.scannerControls) {
      this.scannerControls.stop();
      this.scannerControls = null;
    }
    
    if (this.codeReader) {
      this.codeReader.reset();
      this.codeReader = null;
    }
    
    this.isScanning = false;
    this.flashOn = false;
    this.showQrModal = false;
    this.isLoadingCamera = false;
    this.cameraError = null;
  } catch (error) {
    console.error('Error stopping scanner:', error);
  }
}

async handleScanResult(content: string) {
    // Stop scanner immediately
    await this.stopScanner();
    
    // Extract asset ID
    const assetId = this.extractAssetIdFromUrl(content);
    
    if (!assetId) {
      this.showToast('Invalid QR code format', 'danger');
      return;
    }

    const loading = await this.loadingCtrl.create({
      message: 'Loading asset...'
    });
    await loading.present();

    try {
      // Verify asset exists before navigating
      const assetExists = await this.verifyAssetExists(assetId);
      if (!assetExists) {
        throw new Error('Asset not found');
      }
      
      // Navigate to the details route
      this.router.navigate(['/assets', assetId]);
    } catch (error) {
      console.error('Error handling scan result:', error);
      this.showToast('Asset not found', 'danger');
    } finally {
      await loading.dismiss();
    }
  }

   private async verifyAssetExists(assetId: number): Promise<boolean> {
    try {
      await this.http.get(
        `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets/${assetId}`,
        { headers: { 'Authorization': `Bearer ${this.currentToken}` } }
      ).toPromise();
      return true;
    } catch (error) {
      return false;
    }
  }

  async enterAssetIdManually() {
  const alert = await this.alertController.create({
    header: 'Enter Asset ID',
    inputs: [
      {
        name: 'assetId',
        type: 'number',
        placeholder: 'Asset ID'
      }
    ],
    buttons: [
      {
        text: 'Cancel',
        role: 'cancel'
      },
      {
        text: 'Load',
        handler: async (data) => {
          if (data.assetId) {
            const assetId = parseInt(data.assetId, 10);
            if (!isNaN(assetId)) {
              await this.handleScannedAsset(assetId);
            }
          }
        }
      }
    ]
  });

  await alert.present();
}


async toggleFlash() {
  if (!this.videoElement?.nativeElement?.srcObject) return;
  
  const stream = this.videoElement.nativeElement.srcObject as MediaStream;
  const track = stream.getVideoTracks()[0];
  
  if (!track) {
    this.showToast('No video track available', 'warning');
    return;
  }

  const capabilities = track.getCapabilities();
  if (!('torch' in capabilities)) {
    this.showToast('Flash not available on this device', 'warning');
    return;
  }
  
  try {
    this.flashOn = !this.flashOn;
    await track.applyConstraints({
      advanced: [{ torch: this.flashOn } as any]
    });
  } catch (error) {
    console.error('Error toggling flash:', error);
    this.flashOn = false;
    this.showToast('Could not toggle flash', 'warning');
  }
}


  async openAssignModal() {
    try {
      if (!this.currentToken) {
        throw new Error('No authentication token available');
      }

      const students: any = await this.http.get(
        `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets/students`,
        { headers: { 'Authorization': `Bearer ${this.currentToken}` } }
      ).toPromise();
      this.students = students;
      this.showAssignModal = true;
    } catch (error) {
      this.showToast('Failed to load students', 'danger');
    }
  }

  async editAsset() {
    if (!this.selectedAsset) return;

    const loading = await this.loadingCtrl.create({
      message: 'Updating asset...'
    });
    await loading.present();

    const formData = new FormData();
    formData.append('assetName', this.selectedAsset.assetName || '');
    formData.append('assetDescription', this.selectedAsset.assetDescription || '');
    formData.append('serialNumber', this.selectedAsset.serialNumber || '');
    formData.append('assetTypeId', (this.selectedAsset.assetTypeId?.toString() || '1'));
  
    if (this.selectedImage && typeof this.selectedImage === 'string') {
      try {
        const response = await fetch(this.selectedImage);
        const blob = await response.blob();
        formData.append('imageFile', blob, 'asset-image.jpg');
      } catch (error) {
        console.error('Error converting image:', error);
      }
    }

    try {
      if (!this.currentToken) {
        throw new Error('No authentication token available');
      }

      await this.http.put(
        `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets/${this.selectedAsset.assetId}`,
        formData,
        { headers: { 'Authorization': `Bearer ${this.currentToken}` } }
      ).toPromise();
      
      this.showToast('Asset updated successfully', 'success');
      await this.loadAssets();
    } catch (error) {
      this.showToast('Failed to update asset', 'danger');
    } finally {
      await loading.dismiss();
    }
  }

  onEditImageSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        this.editAssetImage = reader.result;
        this.selectedAsset.imageFile = file;
      };
      reader.readAsDataURL(file);
    }
  }

async updateAsset() {
  if (!this.selectedAsset) return;

  const loading = await this.loadingCtrl.create({
    message: 'Updating asset...'
  });
  await loading.present();

  try {
    // Create FormData object
    const formData = new FormData();
    
    // Append all required fields with proper validation
    formData.append('AssetName', this.selectedAsset.assetName || '');
    formData.append('AssetDescription', this.selectedAsset.assetDescription || '');
    formData.append('SerialNumber', this.selectedAsset.serialNumber || '');
    
    // Ensure assetTypeId is a valid number from assetTypes
    const validType = this.assetTypes.find(t => t.assetTypeID === this.selectedAsset.assetTypeId);
    formData.append('AssetTypeId', (validType ? validType.assetTypeID : 1).toString());
    
    // Ensure assetStatusId is a valid number from assetStatuses
    const validStatus = this.assetStatuses.find(s => s.assetStatusId === this.selectedAsset.assetStatusId);
    formData.append('AssetStatusId', (validStatus ? validStatus.assetStatusId : 1).toString());

    // Handle image file if present
    if (this.selectedAsset.imageFile) {
      formData.append('ImageFile', this.selectedAsset.imageFile);
    }

    // Add authorization header
    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.currentToken}`
    });

    // Make the PUT request
    await this.http.put(
      `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets/${this.selectedAsset.assetId}`,
      formData,
      { headers: headers }
    ).toPromise();
    
    this.showToast('Asset updated successfully', 'success');
    this.showEditModal = false;
    this.showDetailsModal = false;
    await this.loadAssets();
  } catch (error) {
    console.error('Update error:', error);
    let errorMessage = 'Failed to update asset';
    
    if (typeof error === 'object' && error !== null && 'error' in error) {
      const err = (error as { error?: any }).error;
      if (err && typeof err === 'object') {
        if (err.errors) {
          errorMessage = Object.values(err.errors).join('\n');
        } else if (err.title) {
          errorMessage = err.title;
        }
      }
    }
    
    this.showToast(errorMessage, 'danger');
  } finally {
    await loading.dismiss();
  }
}

  openEvaluateModal() {
    if (!this.selectedAsset) return;
    
    this.newEvaluation = {
      evaluationName: '',
      evaluationDescription: '',
      assetConditionId: this.assetConditions.length > 0 ? this.assetConditions[0].assetConditionId : 1,
      assetId: this.selectedAsset.assetId
    };
    
    this.showEvaluateModal = true;
  }
async openEditModal() {
  if (!this.selectedAsset) return;

  const loading = await this.loadingCtrl.create({
    message: 'Preparing edit...'
  });
  await loading.present();

  try {
    // Ensure we have the latest details with IDs
    const fullDetails = await this.loadAssetDetails(this.selectedAsset.assetId);
    this.selectedAsset = {
      ...this.selectedAsset,
      ...fullDetails
    };

    // Set the edit image
    this.editAssetImage = this.getAssetImageUrl(this.selectedAsset.imagePath);

    // Ensure status ID is set
    if (!this.selectedAsset.assetStatusId && this.assetStatuses.length > 0) {
      this.selectedAsset.assetStatusId = this.assetStatuses[0].assetStatusId;
    }

    this.showEditModal = true;
  } catch (error) {
    console.error('Error preparing edit:', error);
    this.showToast('Failed to prepare asset for editing', 'danger');
  } finally {
    await loading.dismiss();
  }
}

  async assignAsset() {
    if (!this.selectedAsset || !this.newAsset.assignedToId) return;

    const loading = await this.loadingCtrl.create({
      message: 'Assigning asset...'
    });
    await loading.present();

    try {
      if (!this.currentToken) {
        throw new Error('No authentication token available');
      }

      await this.http.patch(
        `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets/${this.selectedAsset.assetId}/assign`,
        { userId: this.newAsset.assignedToId },
        { headers: { 'Authorization': `Bearer ${this.currentToken}` } }
      ).toPromise();
      
      this.showAssignModal = false;
      this.showDetailsModal = false;
      await this.loadAssets();
      this.showToast('Asset assigned successfully', 'success');
    } catch (error) {
      this.showToast('Failed to assign asset', 'danger');
    } finally {
      await loading.dismiss();
    }
  }

  async showToast(message: string, color: string = 'primary') {
    const toast = await this.toastCtrl.create({
      message,
      duration: 3000,
      color
    });
    await toast.present();
  }

  openDeleteModal() {
    this.showDeleteModal = true;
  }

  async deleteAsset() {
    if (!this.selectedAsset) return;

    const loading = await this.loadingCtrl.create({
      message: 'Deleting asset...'
    });
    await loading.present();

    try {
      if (!this.currentToken) {
        throw new Error('No authentication token available');
      }

      await this.http.delete(
        `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets/${this.selectedAsset.assetId}`,
        { headers: { 'Authorization': `Bearer ${this.currentToken}` } }
      ).toPromise();
      
      this.showDeleteModal = false;
      this.showDetailsModal = false;
      await this.loadAssets();
      this.showToast('Asset deleted successfully', 'success');
    } catch (error) {
      this.showToast('Failed to delete asset', 'danger');
    } finally {
      await loading.dismiss();
    }
  }

  getConditionColor(conditionId: number): string {
    const condition = this.assetConditions.find(c => c.assetConditionId === conditionId);
    if (!condition) return 'medium';
    
    switch(condition.conditionName.toLowerCase()) {
      case 'new': return 'success';
      case 'good': return 'success';
      case 'fair': return 'warning';
      case 'poor': 
      case 'broken': 
        return 'danger';
      default: return 'medium';
    }
  }

  onEvaluationImageSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      this.evaluationImageFile = file;
      
      const reader = new FileReader();
      reader.onload = () => {
        this.selectedImage = reader.result;
      };
      reader.readAsDataURL(file);
    }
  }

  async submitEvaluation() {
    if (!this.selectedAsset) return;

    if (!this.newEvaluation.evaluationName) {
      this.showToast('Evaluation name is required', 'danger');
      return;
    }

    const loading = await this.loadingCtrl.create({
      message: 'Submitting evaluation...'
    });
    await loading.present();

    try {
      if (!this.currentToken) {
        throw new Error('No authentication token available');
      }

      const formData = new FormData();
      formData.append('EvaluationName', this.newEvaluation.evaluationName);
      formData.append('EvaluationDescription', this.newEvaluation.evaluationDescription || '');
      formData.append('AssetConditionId', this.newEvaluation.assetConditionId.toString());
      
      if (this.evaluationImageFile) {
        formData.append('ImageFile', this.evaluationImageFile);
      }

      await this.http.post(
        `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets/${this.selectedAsset.assetId}/evaluations`,
        formData,
        { headers: { 'Authorization': `Bearer ${this.currentToken}` } }
      ).toPromise();
      
      this.showToast('Evaluation submitted successfully', 'success');
      this.showEvaluateModal = false;
      this.showDetailsModal = false;
      await this.loadAssetEvaluations(this.selectedAsset.assetId);
      
      this.newEvaluation = {
        evaluationName: '',
        evaluationDescription: '',
        assetConditionId: this.assetConditions.length > 0 ? this.assetConditions[0].assetConditionId : 1,
        assetId: this.selectedAsset.assetId
      };
      this.evaluationImageFile = null;
      this.selectedImage = null;
    } catch (error: unknown) {
      console.error('Evaluation error:', error);
      let errorMessage = 'Failed to submit evaluation';
      
      if (typeof error === 'object' && error !== null && 'error' in error) {
        const err = (error as { error?: any }).error;
        if (err && typeof err === 'object') {
          if (err.errors) {
            errorMessage = Object.values(err.errors).join('\n');
          } else if (err.title) {
            errorMessage = err.title;
          }
        }
      }
      
      this.showToast(errorMessage, 'danger');
    } finally {
      await loading.dismiss();
    }
  }

  get filteredReturnRequests(): AssetReturnRequest[] {
  if (!this.returnRequests) return [];
  
  switch(this.returnRequestFilter) {
    case 'pending':
      return this.returnRequests.filter(r => r.status.toLowerCase() === 'pending');
    case 'inprogress':
      return this.returnRequests.filter(r => r.status.toLowerCase() === 'inprogress');
    case 'completed':
      return this.returnRequests.filter(r => r.status.toLowerCase() === 'completed');
    default:
      return this.returnRequests;
  }
}

  async loadAssetEvaluations(assetId: number) {
    try {
      if (!this.currentToken) {
        throw new Error('No authentication token available');
      }

      const evaluations: any = await this.http.get(
        `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets/${assetId}/evaluations`,
        { headers: { 'Authorization': `Bearer ${this.currentToken}` } }
      ).toPromise();
      this.evaluations = evaluations;
    } catch (error) {
      console.error('Error loading evaluations:', error);
    }
  }

  // Add these methods to your component
searchAssets() {
  if (!this.searchTerm || this.searchTerm.trim() === '') {
    this.isSearching = false;
    this.filteredAssets = [...this.assets];
    return;
  }

  this.isSearching = true;
  const term = this.searchTerm.toLowerCase();
  
  this.filteredAssets = this.assets.filter(asset => 
    (asset.assetName && asset.assetName.toLowerCase().includes(term)) ||
    (asset.serialNumber && asset.serialNumber.toLowerCase().includes(term)) ||
    (asset.assetDescription && asset.assetDescription.toLowerCase().includes(term)) ||
    (asset.assetType && asset.assetType.toLowerCase().includes(term)) ||
    (asset.assetStatus && asset.assetStatus.toLowerCase().includes(term))
  );
}

clearSearch() {
  this.searchTerm = '';
  this.isSearching = false;
  this.filteredAssets = [...this.assets];
}

 async saveQrCodeToServer(assetId: number, qrCodeDataUrl: string): Promise<string> {
  try {
    // Convert data URL to blob
    const blob = this.dataURLtoBlob(qrCodeDataUrl);
    
    // Create FormData
    const formData = new FormData();
    formData.append('qrCodeFile', blob, `qrcode-${assetId}.png`);
    
    // Get auth token
    const token = this.authService.getValidToken();
    if (!token) throw new Error('No authentication token available');

    // Make the request
    const response: any = await this.http.post(
      `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/Assets/${assetId}/upload-qr`,
      formData,
      { headers: { 'Authorization': `Bearer ${token}` } }
    ).toPromise();
    
    return response.qrPath;
  } catch (error) {
    console.error('Error saving QR code:', error);
    throw error;
  }
}

private dataURLtoBlob(dataurl: string): Blob {
  const arr = dataurl.split(',');
  const mime = arr[0].match(/:(.*?);/)![1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  
  return new Blob([u8arr], { type: mime });
}

async generateAndStoreQrCode(assetId: number): Promise<string> {
  try {
    // Generate QR code
    const assetLink = `${window.location.origin}/assets/${assetId}`;
    const qrCodeDataUrl = await QRCode.toDataURL(assetLink, {
      errorCorrectionLevel: 'H',
      margin: 1,
      width: 200
    });

    // Store QR code
    const qrPath = await this.saveQrCodeToServer(assetId, qrCodeDataUrl);
    return qrPath;
  } catch (error) {
    console.error('Error generating/storing QR code:', error);
    throw error;
  }
}
// Add to your component methods

// Open return request modal (Admin only)
async openReturnRequestModal() {
  if (!this.selectedAsset) return;
  
  this.newReturnRequest = {
    assetId: this.selectedAsset.assetId,
    reason: '',
    dueDate: undefined
  };
  
  this.showReturnRequestModal = true;
}

// Create return request
async createReturnRequest() {
  if (!this.selectedAsset) return;

  const loading = await this.loadingCtrl.create({
    message: 'Creating return request...'
  });
  await loading.present();

  try {
    const response: any = await this.http.post(
      `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/AssetReturn/request-return`,
      this.newReturnRequest,
      { headers: { 'Authorization': `Bearer ${this.currentToken}` } }
    ).toPromise();

    this.showReturnRequestModal = false;
    this.showToast('Return request created successfully', 'success');
    await this.loadReturnRequests();
  } catch (error) {
    this.showToast('Failed to create return request', 'danger');
  } finally {
    await loading.dismiss();
  }
}

// Student sign off with signature
async openStudentSignOff(request: AssetReturnRequest) {
  console.log('Opening student sign off for request:', request.assetReturnRequestId);
  this.currentReturnRequest = request;
  this.signatureType = 'student';
  this.showSignatureModal = true;
}

// Admin evaluation with signature
async openAdminEvaluation(request: AssetReturnRequest) {
  console.log('Opening admin evaluation for request:', request.assetReturnRequestId);
  this.currentReturnRequest = request;
  this.signatureType = 'admin';
  this.showReturnEvaluationModal = true;
}

// Handle signature save
async onSignatureSaved(dataUrl: string) {
  this.signatureDataUrl = dataUrl;
  this.showSignatureModal = false;

  if (this.signatureType === 'student') {
    await this.submitStudentSignOff();
  } else {
    // For admin, we'll use the signature in the evaluation modal
    this.showReturnEvaluationModal = true;
  }
}

// Submit student sign off
async submitStudentSignOff() {
  if (!this.currentReturnRequest || !this.signatureDataUrl) return;

  const loading = await this.loadingCtrl.create({
    message: 'Submitting sign off...'
  });
  await loading.present();

  try {
    // Convert signature to file
    const signatureFile = this.dataURLtoFile(this.signatureDataUrl, 'signature.png');
    
    const formData = new FormData();
    formData.append('Notes', `Student signed off with electronic signature`);
    formData.append('SignatureFile', signatureFile);

    await this.http.post(
      `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/AssetReturn/${this.currentReturnRequest.assetReturnRequestId}/student-signoff`,
      formData,
      { headers: { 'Authorization': `Bearer ${this.currentToken}` } }
    ).toPromise();

    this.showToast('Sign off submitted successfully', 'success');
    await this.loadReturnRequests();
  } catch (error) {
    this.showToast('Failed to submit sign off', 'danger');
  } finally {
    await loading.dismiss();
    this.signatureDataUrl = null;
    this.currentReturnRequest = null;
  }
}

// Submit admin evaluation
async submitReturnEvaluation() {
  if (!this.currentReturnRequest) return;

  const loading = await this.loadingCtrl.create({
    message: 'Submitting evaluation...'
  });
  await loading.present();

  try {
    const formData = new FormData();
    formData.append('AssetConditionId', this.newReturnEvaluation.assetConditionId.toString());
    formData.append('EvaluationNotes', this.newReturnEvaluation.evaluationNotes);
    
    if (this.returnEvaluationImageFile) {
      formData.append('ImageFile', this.returnEvaluationImageFile);
    }
    
    if (this.signatureDataUrl) {
      const signatureFile = this.dataURLtoFile(this.signatureDataUrl, 'admin-signature.png');
      formData.append('SignatureFile', signatureFile);
    }

    await this.http.post(
      `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/AssetReturn/${this.currentReturnRequest.assetReturnRequestId}/admin-evaluate`,
      formData,
      { headers: { 'Authorization': `Bearer ${this.currentToken}` } }
    ).toPromise();

    this.showReturnEvaluationModal = false;
    this.showToast('Evaluation submitted successfully', 'success');
    await this.loadReturnRequests();
  } catch (error) {
    this.showToast('Failed to submit evaluation', 'danger');
  } finally {
    await loading.dismiss();
    this.signatureDataUrl = null;
    this.currentReturnRequest = null;
    this.returnEvaluationImageFile = null;
    this.selectedReturnEvaluationImage = null;
  }
}

// Load return requests
async loadReturnRequests() {
  try {
    const response: any = await this.http.get(
      `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/AssetReturn`,
      { headers: { 'Authorization': `Bearer ${this.currentToken}` } }
    ).toPromise();
    
    this.returnRequests = response;
  } catch (error) {
    console.error('Error loading return requests:', error);
    this.returnRequests = [];
  }
}

getPendingRequestsCount(): number {
  return this.returnRequests.filter(request => 
    request.status.toLowerCase() === 'pending').length;
}

// Add a method to open all return requests modal
openAllReturnRequestsModal() {
  this.showReturnModal = true;
}

// Helper method to convert data URL to file
private dataURLtoFile(dataUrl: string, filename: string): File {
  const arr = dataUrl.split(',');
  const mime = arr[0].match(/:(.*?);/)![1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  
  return new File([u8arr], filename, { type: mime });
}

// On evaluation image selected
onReturnEvaluationImageSelected(event: any) {
  const file = event.target.files[0];
  if (file) {
    this.returnEvaluationImageFile = file;
    
    const reader = new FileReader();
    reader.onload = () => {
      this.selectedReturnEvaluationImage = reader.result;
    };
    reader.readAsDataURL(file);
  }
}

// Get return status color
// Update your getReturnStatusColor method
getReturnStatusColor(status: string): string {
  const statusLower = status.toLowerCase();
  switch (statusLower) {
    case 'pending': return 'warning';
    case 'inprogress': return 'primary';
    case 'completed': return 'success';
    case 'cancelled': return 'danger';
    default: return 'medium';
  }
}
async viewReturnDetails(request: AssetReturnRequest) {
  console.log('Viewing details for request:', request.assetReturnRequestId);
  
  // Load full request details with evaluations
  try {
    const response: any = await this.http.get(
      `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/api/AssetReturn/${request.assetReturnRequestId}`,
      { headers: { 'Authorization': `Bearer ${this.currentToken}` } }
    ).toPromise();
    
    this.selectedReturnRequest = response;
    this.showReturnDetailsModal = true;
  } catch (error) {
    console.error('Error loading return request details:', error);
    this.showToast('Failed to load request details', 'danger');
  }
}


getStudentSignaturePath(notes: string): string | null {
  if (!notes) return null;
  // Match the student signature path after the sign-off text
  const match = notes.match(/Student signed off with electronic signature[\s\S]*?Signature file uploaded:\s*(\/Uploads\/signatures\/[^\s\n]+)/i);
  return match ? `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com${match[1]}` : null;
}

getAdminSignaturePath(notes: string): string | null {
  if (!notes) return null;
  // Match the admin signature path specifically
  const match = notes.match(/Admin signature uploaded:\s*(\/Uploads\/signatures\/[^\s\n]+)/i);
  return match ? `http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com${match[1]}` : null;
}


getTomorrowDate(): string {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return tomorrow.toISOString();
}

getMaxDate(): string {
  const maxDate = new Date();
  maxDate.setFullYear(maxDate.getFullYear() + 1); 
  return maxDate.toISOString();
}


}