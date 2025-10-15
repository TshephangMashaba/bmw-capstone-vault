import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ModalController, ToastController } from '@ionic/angular';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { AuthService } from 'src/app/Services/auth.service';
import { environment } from 'src/environments/environment';



// Interfaces
interface ProjectDayAssetResponseDto {
  id: number;
  name: string;
  description: string;
  quantityAvailable: number;
  maxLoanDuration: number;
  imageUrl: string;
  createdAt: Date;
}
interface ProjectDayCartItemAddDto {
  assetId: number;
  quantity: number;
  duration: number;
}

interface ProjectDayCartItemDto {
   itemId: number; 
  assetId: number;
  assetName: string;
  quantity: number;
  duration: number;
  imageUrl: string;
}


interface ProjectDayOrderCreateDto {
  projectName: string;
  justification: string;
  requestDate: Date;
}
interface ProjectDayEvaluationResponseDto {
  id: number;
  assetId: number;
  assetName: string;
  evaluatedBy: string;
  evaluationDate: Date;
  condition: string;
  notes: string;
  functionalityScore: number;
}

interface ProjectDayEvaluationCreateDto {
  assetId: number;
  condition: string;
  notes: string;
  functionalityScore: number;
}


@Component({
  selector: 'app-asset-details',
  templateUrl: './asset-details.component.html',
  styleUrls: ['./asset-details.component.css'],
  standalone: false
})

export class AssetDetailsComponent {
  @Input() selectedAsset: ProjectDayAssetResponseDto | null = null;
  @Output() assetUpdated = new EventEmitter<ProjectDayAssetResponseDto>();
  @Output() assetDeleted = new EventEmitter<number>(); // Emit just the ID
  @Input() cartItems: ProjectDayCartItemDto[] = [];
@Output() addToCart = new EventEmitter<ProjectDayCartItemAddDto>();
@Output() removeFromCart = new EventEmitter<number>();
@Input() isAdmin: boolean = false;


  ngOnChanges() {
  if (this.selectedAsset) {
    this.isAssetModalOpen = true;
  } else {
    this.isAssetModalOpen = false;
  }
}

 // Modal states - ADD THESE PROPERTIES
  isAssetModalOpen = false;
  isEditModalOpen = false;
  isDeleteModalOpen = false;
  isEvaluationsModalOpen = false;
  isCreateEvaluationModalOpen = false;
  isEvaluationDetailsModalOpen = false;
  
  // Form groups
  editForm: FormGroup;
  evaluationForm: FormGroup;
  
  // Data
  evaluations: ProjectDayEvaluationResponseDto[] = [];
  selectedEvaluation: ProjectDayEvaluationResponseDto | null = null;
  editPreviewImage: string | ArrayBuffer | null = null;
  selectedDuration = 3;
  durationOptions = [1, 3, 5, 7, 14, 30];
  
  // Loading states
  isUpdatingAsset = false;
  isDeletingAsset = false;
  isSubmittingEvaluation = false;
  isLoadingEvaluations = false;
  
  private apiUrl = 'http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/';

constructor(
    private modalCtrl: ModalController,
    private fb: FormBuilder,
    private http: HttpClient,
    private authService: AuthService,
    private toastController: ToastController
  ) {
    this.editForm = this.fb.group({
      name: ['', Validators.required],
      description: [''],
      maxLoanDuration: [7, [Validators.required, Validators.min(1)]],
      quantityAvailable: [1, [Validators.required, Validators.min(1)]],
      imageFile: [null]
    });
    
    this.evaluationForm = this.fb.group({
      condition: ['', Validators.required],
      functionalityScore: [3, [Validators.required, Validators.min(1), Validators.max(5)]],
      notes: ['']
    });
  }


  // Open/Close methods for modals
  openAssetModal() {
    this.isAssetModalOpen = true;
    this.loadEvaluations();
  }

  closeAssetModal() {
    this.isAssetModalOpen = false;
  }

openEditModal() {
  if (!this.selectedAsset) return;
  
  this.editForm = this.fb.group({
    name: [this.selectedAsset.name, [Validators.minLength(2), Validators.maxLength(100)]],
    description: [this.selectedAsset.description, Validators.maxLength(500)],
    maxLoanDuration: [this.selectedAsset.maxLoanDuration, [Validators.min(1), Validators.max(365)]],
    quantityAvailable: [this.selectedAsset.quantityAvailable, [Validators.min(1), Validators.max(100)]],
    imageFile: [null]
  });
    
  if (this.selectedAsset.imageUrl) {
    this.editPreviewImage = this.getFullImageUrl(this.selectedAsset.imageUrl);
  }
  
  this.isEditModalOpen = true;
}

  closeEditModal() {
    this.isEditModalOpen = false;
    this.editPreviewImage = null;
    this.editForm.reset();
  }

  openDeleteModal() {
    this.isDeleteModalOpen = true;
  }

  closeDeleteModal() {
    this.isDeleteModalOpen = false;
  }

  openEvaluationsModal() {
     if (!this.selectedAsset) return;
  

  this.loadEvaluations();
  this.isEvaluationsModalOpen = true;
  }

  closeEvaluationsModal() {
    this.isEvaluationsModalOpen = false;
  }

  openCreateEvaluationModal() {
    this.isCreateEvaluationModalOpen = true;
  }

  closeCreateEvaluationModal() {
    this.isCreateEvaluationModalOpen = false;
    this.evaluationForm.reset({
      condition: '',
      functionalityScore: 3,
      notes: ''
    });
  }

  openEvaluationDetailsModal() {
    this.isEvaluationDetailsModalOpen = true;
  }

  closeEvaluationDetailsModal() {
    this.isEvaluationDetailsModalOpen = false;
    this.selectedEvaluation = null;
  }

  // Image handling
  onEditImageSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      this.editForm.patchValue({ imageFile: file });
      
      const reader = new FileReader();
      reader.onload = () => {
        this.editPreviewImage = reader.result;
      };
      reader.readAsDataURL(file);
    }
  }

  // Asset methods
async updateAsset() {
  if (this.editForm.invalid || !this.selectedAsset) return;
  
  this.isUpdatingAsset = true;
  try {
    const formData = new FormData();
    
    // Include all fields
    formData.append('Name', this.editForm.value.name || this.selectedAsset.name);
    formData.append('Description', this.editForm.value.description || this.selectedAsset.description || '');
    formData.append('QuantityAvailable', this.editForm.value.quantityAvailable?.toString() || this.selectedAsset.quantityAvailable.toString());
    formData.append('MaxLoanDuration', this.editForm.value.maxLoanDuration?.toString() || this.selectedAsset.maxLoanDuration.toString());
    
    // Handle image - either new file or existing URL
    if (this.editForm.value.imageFile) {
      formData.append('ImageFile', this.editForm.value.imageFile);
    } else if (this.selectedAsset.imageUrl) {
      formData.append('ExistingImageUrl', this.selectedAsset.imageUrl);
    }

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.authService.getValidToken()}`
    });

    const url = `${this.apiUrl}api/project-day-assets/assets/${this.selectedAsset.id}`;
    
    const updatedAsset = await this.http.put<ProjectDayAssetResponseDto>(
      url,
      formData,
      { headers }
    ).toPromise();

    if (updatedAsset) {
      this.selectedAsset = updatedAsset;
      this.assetUpdated.emit(updatedAsset);
      this.showToast('Asset updated successfully', 'success');
      this.closeEditModal();
      this.closeAssetModal();
      window.location.href = '/vault';
    }
  } catch (error) {
    console.error('Full error:', error);
    if (error instanceof HttpErrorResponse) {
      console.error('Error details:', error.error);
      
      let errorMessage = 'Failed to update asset';
      if (error.error?.errors) {
        errorMessage = Object.entries(error.error.errors)
          .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : value}`)
          .join('\n');
      } else if (error.error?.title) {
        errorMessage = error.error.title;
      }
      
      this.showToast(errorMessage, 'danger');
    } else {
      this.showToast('Failed to update asset', 'danger');
    }
  } finally {
    this.isUpdatingAsset = false;
  }
}


async confirmDelete() {
  if (!this.selectedAsset) return;
  
  this.isDeletingAsset = true;
  try {
    await this.http.delete(
      `${this.apiUrl}api/project-day-assets/assets/${this.selectedAsset.id}`,
      { headers: this.getHeaders() }
    ).toPromise();
    
    this.assetDeleted.emit(this.selectedAsset.id); // Emit just the ID
    this.showToast('Asset deleted successfully', 'success');
    this.closeDeleteModal();
    this.closeAssetModal();
      window.location.href = '/vault';
  } catch (error) {
      console.error('Error deleting asset:', error);
      this.showToast('Failed to delete asset', 'danger');
    } finally {
      this.isDeletingAsset = false;
    }
  }

  // Evaluation methods
async loadEvaluations() {
  if (!this.selectedAsset) return;
  
  this.isLoadingEvaluations = true;
  try {
    this.evaluations = await this.http.get<ProjectDayEvaluationResponseDto[]>(
      `${this.apiUrl}api/project-day-assets/evaluations/asset/${this.selectedAsset.id}`,
      { headers: this.getHeaders() }
    ).toPromise() || [];
  } catch (error) {
    console.error('Error loading evaluations:', error);
    await this.showToast('Failed to load evaluations', 'danger');
  } finally {
    this.isLoadingEvaluations = false;
  }
}

async submitEvaluation() {
  if (this.evaluationForm.invalid || !this.selectedAsset) return;
  
  this.isSubmittingEvaluation = true;
  try {
    const evaluation = {
      assetId: this.selectedAsset.id,
      condition: this.evaluationForm.value.condition,
      notes: this.evaluationForm.value.notes || '', // Ensure notes is never null
      functionalityScore: this.evaluationForm.value.functionalityScore
    };

    console.log('Submitting evaluation:', evaluation);

    const createdEvaluation = await this.http.post<ProjectDayEvaluationResponseDto>(
      `${this.apiUrl}api/project-day-assets/evaluations`,
      evaluation,
      { 
        headers: this.getHeaders(),
        observe: 'response'
      }
    ).toPromise();

    if (createdEvaluation && createdEvaluation.body) {
      this.evaluations = [createdEvaluation.body, ...this.evaluations];
      await this.showToast('Evaluation submitted successfully', 'success');
      this.closeCreateEvaluationModal();
    }
  } catch (error: any) {
    console.error('Error submitting evaluation:', error);
    
    let errorMessage = 'Failed to submit evaluation';
    if (error.error) {
      if (typeof error.error === 'string') {
        errorMessage = error.error;
      } else if (error.error.errors) {
        errorMessage = Object.values(error.error.errors).join(', ');
      } else if (error.error.message) {
        errorMessage = error.error.message;
      }
    }
    
    await this.showToast(errorMessage, 'danger');
  } finally {
    this.isSubmittingEvaluation = false;
  }
}

  viewEvaluationDetails(evaluation: ProjectDayEvaluationResponseDto) {
    this.selectedEvaluation = evaluation;
    this.openEvaluationDetailsModal();
  }

  // Helper methods
  private getHeaders() {
    const token = this.authService.getValidToken();
    return new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });
  }

  getFullImageUrl(relativePath: string | undefined): string | null {
    if (!relativePath) return null;
    return `${this.apiUrl}${relativePath}`;
  }

  getAssetIcon(assetId: number): string {
    const asset = this.selectedAsset;
    if (!asset) return 'cube';
    
    if (asset.name.toLowerCase().includes('laptop')) return 'laptop';
    if (asset.name.toLowerCase().includes('monitor')) return 'tv';
    if (asset.name.toLowerCase().includes('vr')) return 'vr';
    return 'cube';
  }
  
  getAssetColor(assetId: number): string {
    const asset = this.selectedAsset;
    if (!asset) return '#0066cc';
    
    if (asset.name.toLowerCase().includes('laptop')) return '#0066cc';
    if (asset.name.toLowerCase().includes('monitor')) return '#cc0000';
    if (asset.name.toLowerCase().includes('vr')) return '#00aa55';
    return '#9966ff';
  }

  getAssetGradient(assetId: number): string {
    const color = this.getAssetColor(assetId);
    return `linear-gradient(135deg, ${color} 0%, ${this.darkenColor(color, 20)} 100%)`;
  }

  private darkenColor(color: string, percent: number): string {
    // Simplified color darkening - replace with a proper implementation if needed
    return color;
  }

  async showToast(message: string, color: string = 'primary') {
    const toast = await this.toastController.create({
      message,
      duration: 3000,
      color,
      position: 'top'
    });
    await toast.present();
  }

  // Cart methods (these would need to be implemented or passed from parent)
isInCart(assetId: number): boolean {
  return this.cartItems.some(item => item.assetId === assetId);
}

getCartItemId(assetId: number): number {
  const item = this.cartItems.find(i => i.assetId === assetId);
  return item ? item.itemId : 0;
}

addSelectedToCart() {
  if (!this.selectedAsset) return;
  
  const addDto: ProjectDayCartItemAddDto = {
    assetId: this.selectedAsset.id,
    quantity: 1,
    duration: this.selectedDuration
  };
  
  this.addToCart.emit(addDto);
  this.closeAssetModal();
 window.location.href = '/vault';
}

removeSelectedFromCart() {
  const itemId = this.getCartItemId(this.selectedAsset?.id || 0);
  if (itemId) {
    this.removeFromCart.emit(itemId);
  }
}
}