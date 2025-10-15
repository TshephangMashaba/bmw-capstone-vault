import { Component, OnInit } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { environment } from 'src/environments/environment';
import { AuthService } from 'src/app/Services/auth.service';
import { ModalController, ToastController } from '@ionic/angular';
import { Router } from '@angular/router';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { SystemLoaderService } from 'src/app/Services/system-loaders.service';
import { formatDate } from '@angular/common';
import { Observable } from 'rxjs';
import { NotificationsService } from 'src/app/Services/notifications.service';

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
// Add this to your interfaces
interface ProjectDayCartItemUpdateDto {
  quantity?: number;
  duration?: number;
}

interface OrderItemStatusUpdateDto {
  itemId: number;
  status: 'Pending' | 'Approved' | 'Rejected';
  rejectionReason: string | null; 
  collectionDate?: string | null; 
  collectionAddress: string | null;  
}

interface OrderStatusUpdateRequestDto {
  items: OrderItemStatusUpdateDto[];
}

interface ProjectDayCartResponseDto {
  cartId: number;
  items: ProjectDayCartItemDto[];
  totalItems: number;
  totalDuration: number;
}

interface ProjectDayCartItemDto {
   itemId: number; 
  assetId: number;
  assetName: string;
  quantity: number;
  duration: number;
  imageUrl: string;
}

interface ProjectDayOrderResponseDto {
  orderId: number; 
  projectName: string;
  justification: string;
  requestDate: Date;
  status: OrderStatus;
  items: ProjectDayOrderItemDto[];
  createdAt: Date;
  capstoneGroupId: string;
  capstoneGroupName: string; 
}

interface ProjectDayOrderItemDto {
  id: number; 
  assetId: number;
  assetName: string;
  quantity: number;
  duration: number;
  imageUrl: string;
  status?: 'Pending' | 'Approved' | 'Rejected';
  rejectionReason?: string;
  collectionDate?: string;
  collectionAddress?: string; 
}

interface ProjectDayAssetCreateDto {
  name: string;
  description: string;
  quantityAvailable: number;
  maxLoanDuration: number;
  imageFile: File;
}

interface ProjectDayCartItemAddDto {
  assetId: number;
  quantity: number;
  duration: number;
}

interface ProjectDayOrderCreateDto {
  projectName: string;
  justification: string;
  requestDate: Date;
}

enum OrderStatus {
  Pending = 'Pending',
  Approved = 'Approved',
  Rejected = 'Rejected',
  PartiallyProcessed = 'PartiallyProcessed',
  Cancelled = 'Cancelled'
}

@Component({
  selector: 'app-vault',
  templateUrl: './vault.page.html',
  styleUrls: ['./vault.page.scss'],
  standalone: false
})
export class VaultPage implements OnInit {
  private apiUrl =  'http://BMW-Capstone-Hub-Backend-dev.eba-5nzdhbqr.af-south-1.elasticbeanstalk.com/';
  
  // Data properties
  assets: ProjectDayAssetResponseDto[] = [];
  filteredAssets: ProjectDayAssetResponseDto[] = [];
  cartItems: ProjectDayCartItemDto[] = [];
  orders: ProjectDayOrderResponseDto[] = [];
selectedAsset: ProjectDayAssetResponseDto | null = null;
  selectedOrder: ProjectDayOrderResponseDto | null = null;
  orderConfirmation: any = null;
  userCapstoneGroupId: string | null = null;
 unreadCount$: Observable<number>;
  // UI state properties
  isAdmin = false;
  selectedCategory = 'all';
  selectedDuration = 3;
  isAssetModalOpen = false;
  isCartModalOpen = false;
  isCheckoutModalOpen = false;
  isConfirmationModalOpen = false;
  isRequestsModalOpen = false;
  isOrderDetailsModalOpen = false;
  isCreateAssetModalOpen = false;
  isSubmitting = false;
  isCreatingAsset = false;
  previewImage: string | ArrayBuffer | null = null;
  
  // Form groups
  checkoutForm: FormGroup;
  assetForm: FormGroup;
  
  // Status Approval Modal properties
isStatusApprovalModalOpen = false;
statusApprovalOrder: ProjectDayOrderResponseDto | null = null;
statusUpdateRequest: OrderStatusUpdateRequestDto = { items: [] };
isSubmittingApproval = false;

  durationOptions = [1, 3, 5, 7, 14, 30];

  constructor(
    private http: HttpClient,
    private authService: AuthService,
    private fb: FormBuilder,
    private modalCtrl: ModalController,
    private router: Router,
   private toastController: ToastController,
      private loaderService: SystemLoaderService,
         private notificationsService: NotificationsService
  ) {
this.checkoutForm = this.fb.group({
  projectName: ['', Validators.required],
  justification: ['', Validators.required],
  requestDate: [this.getTomorrowDate(), Validators.required] // Changed from getTodayDate()
});

    this.unreadCount$ = this.notificationsService.unreadCount$;

    
    this.assetForm = this.fb.group({
      name: ['', Validators.required],
      description: [''],
      maxLoanDuration: [7, [Validators.required, Validators.min(1)]],
      quantityAvailable: [1, [Validators.required, Validators.min(1)]],
      imageFile: [null]
    });
  }


  ngAfterViewInit() {
  // Stabilize the datetime value changes
  this.checkoutForm.get('requestDate')?.valueChanges.subscribe((value: string) => {
    if (value) {
      const stabilized = this.stabilizeDate(value);
      if (stabilized !== value) {
        this.checkoutForm.get('requestDate')?.setValue(stabilized, { emitEvent: false });
      }
    }
  });
}



private stabilizeDate(dateString: string): string {
  const date = new Date(dateString);
  date.setMilliseconds(0);
  return date.toISOString();
}

 async ngOnInit() {
    await this.loadData();
    await this.loadUserCapstoneGroup();
    this.isAdmin = this.authService.getCurrentUserRole() === 'Admin';
    
    // Load notifications
    this.notificationsService.getUserNotifications();
  }


private async loadUserCapstoneGroup(): Promise<void> {
  try {
    const currentUser = this.authService.getCurrentUser();
    if (!currentUser) {
      console.warn('No current user found');
      return;
    }
    
    // Retrieve capstoneGroupId from user object
    this.userCapstoneGroupId = (currentUser as any).capstoneGroupId || null;
    
    // If not found in user object, fetch from API
    if (!this.isAdmin && !this.userCapstoneGroupId) {
      this.userCapstoneGroupId = await this.getCurrentCapstoneGroupId();
    }
  } catch (error) {
    console.error('Error loading user capstone group:', error);
  }
}

async getCurrentCapstoneGroupId(): Promise<string | null> {
  try {
    const response = await this.http.get<string>(
      `${this.apiUrl}api/project-day-assets/current-group`,
      { headers: this.getHeaders() }
    ).toPromise();

    return response || null;
  } catch (error) {
    console.error('Error fetching capstone group ID:', error);
    return null;
  }
}

  // Computed properties
  get cartItemCount(): number {
    return this.cartItems.reduce((total, item) => total + item.quantity, 0);
  }
  
  get totalAvailableAssets(): number {
    return this.assets.reduce((total, asset) => total + asset.quantityAvailable, 0);
  }
  
get pendingRequestsCount(): number {
  return this.orders.filter(order => order.status === 'Pending').length;
}

  get totalCartDuration(): number {
    return this.cartItems.reduce((total, item) => Math.max(total, item.duration), 0);
  }

  private getHeaders() {
    const token = this.authService.getValidToken();
    return new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });
  }

  // Data loading
// In vault.page.ts
async loadData() {
  try {
    this.assets = await this.getAllAssets();
    this.filteredAssets = [...this.assets];
   
    const cart = await this.getCart();
    this.cartItems = cart?.items || [];
    
    this.orders = await this.getAllOrders();
  } catch (error) {
    console.error('Error loading data:', error);
 
  }
}

handleCartAction(asset: any, event: Event) {
  event.stopPropagation();
  event.preventDefault();
  
  if (this.isInCart(asset.id)) {
    this.removeFromCart(this.getCartItemId(asset.id));
  } else {
    this.addToCart(asset);
  }
}

  // Asset methods
  filterAssets(category: string) {
    this.selectedCategory = category;
    if (category === 'all') {
      this.filteredAssets = [...this.assets];
    } else {
      this.filteredAssets = this.assets.filter(asset => 
        asset.description.toLowerCase().includes(category) || 
        asset.name.toLowerCase().includes(category)
      );
    }
  }



  getAssetIcon(assetId: number): string {
    const asset = this.assets.find(a => a.id === assetId);
    if (!asset) return 'cube';
    
    if (asset.name.toLowerCase().includes('laptop')) return 'laptop';
    if (asset.name.toLowerCase().includes('monitor')) return 'tv';
    if (asset.name.toLowerCase().includes('vr')) return 'vr';
    return 'cube';
  }
  
  getAssetColor(assetId: number): string {
    const asset = this.assets.find(a => a.id === assetId);
    if (!asset) return '#ccc';
   
    return '#000000';
  }

  getAssetGradient(assetId: number): string {
    const color = this.getAssetColor(assetId);
    return `linear-gradient(135deg, ${color} 0%, ${this.darkenColor(color, 20)} 100%)`;
  }

  getAssetName(assetId: number): string {
    return this.assets.find(a => a.id === assetId)?.name || 'Unknown Asset';
  }

getAssetImage(assetId: number): string | undefined {
  const asset = this.assets.find(a => a.id === assetId);
  return asset?.imageUrl;
}

// Add this method to your VaultPage class
getFullImageUrl(relativePath: string | undefined): string | null {
  if (!relativePath) return null;
  
  // Assuming your API serves images from the root
  return `${this.apiUrl}${relativePath}`;
}

isInCart(assetId: number): boolean {
  return this.cartItems.some(item => item.assetId === assetId);
}

// Get the cart item ID for an asset
getCartItemId(assetId: number): number {
  const item = this.cartItems.find(i => i.assetId === assetId);
  return item ? item.itemId : 0;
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



// Add this method to update quantity via API
async updateCartItemQuantity(itemId: number, newQuantity: number) {
  const item = this.cartItems.find(i => i.itemId === itemId);
  if (!item) return;

  const asset = this.assets.find(a => a.id === item.assetId);
  if (!asset || newQuantity > asset.quantityAvailable) {
    this.showToast('Cannot exceed available quantity', 'warning');
    return;
  }

  try {
    // Call API to update quantity
    const updateDto: ProjectDayCartItemUpdateDto = {
      quantity: newQuantity,
      duration: item.duration
    };
    
    await this.http.put(
      `${this.apiUrl}api/project-day-assets/carts/items/${itemId}`,
      updateDto,
      { headers: this.getHeaders() }
    ).toPromise();
    
    // Update local state after successful API call
    item.quantity = newQuantity;
  } catch (error) {
    console.error('Error updating cart item quantity:', error);
    await this.loadData(); // Reload cart data to sync with server
  }
}

// Add these helper methods for quantity adjustments
increaseQuantity(assetId: number) {
  const item = this.cartItems.find(i => i.assetId === assetId);
  if (item) {
    this.updateCartItemQuantity(item.itemId, item.quantity + 1);
  }
}

decreaseQuantity(assetId: number) {
  const item = this.cartItems.find(i => i.assetId === assetId);
  if (item) {
    this.updateCartItemQuantity(item.itemId, item.quantity - 1);
  }
}

async updateCartItem(itemId: number, quantity: number): Promise<void> {
  await this.http.put(
    `${this.apiUrl}api/project-day-assets/carts/items/${itemId}`,
    { quantity },
    { headers: this.getHeaders() }
  ).toPromise();
}

  // Cart methods
async addToCart(asset: ProjectDayAssetResponseDto, initialQuantity: number = 1) {
  if (asset.quantityAvailable <= 0) {
    this.showToast('This item is currently out of stock', 'warning');
    return;
  }

  try {
    const addDto: ProjectDayCartItemAddDto = {
      assetId: asset.id,
      quantity: initialQuantity, 
      duration: Math.min(7, asset.maxLoanDuration)
    };
    
    const item = await this.addItemToCart(addDto);
    this.cartItems = [...this.cartItems, item];
    this.showToast('Item added to cart', 'success');
  } catch (error) {
    console.error('Error adding to cart:', error);
    if (
      typeof error === 'object' &&
      error !== null &&
      'error' in error &&
      (error as any).error &&
      typeof (error as any).error.message === 'string' &&
      (error as any).error.message.includes('out of stock')
    ) {
      this.showToast('This item is no longer available', 'warning');
      await this.loadData(); // Refresh data to get current quantities
    } else {
      this.showToast('Failed to add item to cart', 'danger');
    }
  }
}


// Method to handle viewing an asset
viewAsset(asset: ProjectDayAssetResponseDto) {
  this.selectedAsset = asset;
}

// Handle asset updates
handleAssetUpdated(updatedAsset: ProjectDayAssetResponseDto) {
  const index = this.assets.findIndex(a => a.id === updatedAsset.id);
  if (index >= 0) {
    this.assets[index] = updatedAsset;
    this.filteredAssets = [...this.assets];
  }
  this.selectedAsset = null; // Close the modal
}



// Handle asset deletion
handleAssetDeleted(deletedAssetId: number) {
  this.assets = this.assets.filter(a => a.id !== deletedAssetId);
  this.filteredAssets = [...this.assets];
  this.selectedAsset = null;
}

  async addSelectedToCart() {
    if (!this.selectedAsset) return;
    
    try {
      const addDto: ProjectDayCartItemAddDto = {
        assetId: this.selectedAsset.id,
        quantity: 1,
        duration: this.selectedDuration
      };
      
      const item = await this.addItemToCart(addDto);
      this.cartItems = [...this.cartItems, item];
      this.closeAssetModal();
    } catch (error) {
      console.error('Error adding to cart:', error);
    }
  }

async removeFromCart(itemId: number) {
  try {
    await this.removeCartItem(itemId);
    this.cartItems = this.cartItems.filter(item => item.itemId !== itemId);
    this.showToast('Item removed from cart', 'success');
  } catch (error) {
    console.error('Error removing from cart:', error);
    this.showToast('Failed to remove item from cart', 'danger');
    await this.loadData(); // Reload cart data to sync with server
  }
}

  // Order methods
async proceedToCheckout() {
  // Check if cart is empty
  if (this.cartItems.length === 0) {
    this.showToast('Your cart is empty', 'warning');
    return;
  }

  // Check if any items are out of stock
  const outOfStockItems = this.cartItems.filter(item => {
    const asset = this.assets.find(a => a.id === item.assetId);
    return asset && item.quantity > asset.quantityAvailable;
  });

  if (outOfStockItems.length > 0) {
    this.showToast('Some items in your cart are no longer available. Please update your cart.', 'warning');
    return;
  }

  this.isCartModalOpen = false;
  this.selectedAsset = null; // Add this line
  this.isCheckoutModalOpen = true;
}

async submitOrder() {
  if (this.checkoutForm.invalid) {
    this.showToast('Please fill all required fields correctly', 'danger');
    return;
  }
  
  this.isSubmitting = true;
  try {
    const createDto: ProjectDayOrderCreateDto = {
      projectName: this.checkoutForm.value.projectName,
      justification: this.checkoutForm.value.justification,
      requestDate: new Date(this.checkoutForm.value.requestDate)
    };

    const order = await this.checkout(createDto);
    this.orderConfirmation = order;
    this.cartItems = [];
    this.isCheckoutModalOpen = false;
    this.selectedAsset = null; // Add this line to ensure asset modal doesn't show
    this.isConfirmationModalOpen = true;
    this.orders = await this.getAllOrders();
    this.showToast('Order submitted successfully!', 'success');
     this.assets = await this.getAllAssets();
    this.filteredAssets = [...this.assets];
  } catch (error) {
    console.error('Error submitting order:', error);
    
    let errorMessage = 'An error occurred while submitting your order.';
    if (typeof error === 'object' && error !== null && 'status' in error && (error as any).status === 500) {
      errorMessage = 'Server error occurred. Please try again later.';
    } else if (
      typeof error === 'object' &&
      error !== null &&
      'error' in error &&
      (error as any).error &&
      typeof (error as any).error.message === 'string'
    ) {
      errorMessage = (error as any).error.message;
    }
    
    this.showToast(errorMessage, 'danger');
  } finally {
    this.isSubmitting = false;
  }
}

getTodayDate(): string {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today.toISOString();
}

getMaxDate(): string {
  const maxDate = new Date();
  maxDate.setFullYear(maxDate.getFullYear() + 1); // 1 year from now
  return maxDate.toISOString();
}

validateCollectionDates(): boolean {
  if (!this.statusApprovalOrder) return false;
  
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  
  let isValid = true;
  
  this.statusUpdateRequest.items.forEach(item => {
    if (item.status === 'Approved' && item.collectionDate) {
      const collectionDate = new Date(item.collectionDate);
      if (collectionDate < tomorrow) {
        this.showToast('Collection date must be tomorrow or later', 'warning');
        isValid = false;
      }
    }
  });
  
  return isValid;
}

  async cancelOrder(orderId: number) {
    try {
      await this.cancelOrderRequest(orderId);
      this.orders = this.orders.map(order => 
        order.orderId === orderId ? { ...order, status: OrderStatus.Cancelled } : order
      );
      this.closeOrderDetailsModal();
    } catch (error) {
      console.error('Error cancelling order:', error);
    }
  }

  // Modal methods
  openCartModal() {
    this.isCartModalOpen = true;
  }

  closeCartModal() {
    this.isCartModalOpen = false;
  }

  openRequestsModal() {
    this.isRequestsModalOpen = true;
  }

  closeRequestsModal() {
    this.isRequestsModalOpen = false;
  }

  viewOrderDetails(order: ProjectDayOrderResponseDto) {
    this.selectedOrder = order;
    this.isRequestsModalOpen = false;
    this.isOrderDetailsModalOpen = true;
  }

  closeOrderDetailsModal() {
    this.isOrderDetailsModalOpen = false;
  }

  openCreateAssetModal() {
    this.isCreateAssetModalOpen = true;
  }

  closeCreateAssetModal() {
    this.isCreateAssetModalOpen = false;
    this.previewImage = null;
    this.assetForm.reset();
  }

  closeAssetModal() {
    this.isAssetModalOpen = false;
  }

  closeCheckoutModal() {
    this.isCheckoutModalOpen = false;
    this.selectedAsset = null; 
  }

  closeConfirmationModal() {
    this.isConfirmationModalOpen = false;
  }

  // Asset creation methods
  onImageSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      this.assetForm.patchValue({ imageFile: file });
      
      const reader = new FileReader();
      reader.onload = () => {
        this.previewImage = reader.result;
      };
      reader.readAsDataURL(file);
    }
  }

async createNewAsset() {
  if (this.assetForm.invalid) return;
  
  this.isCreatingAsset = true;
  try {
    const formData = new FormData();
    formData.append('Name', this.assetForm.value.name);
    formData.append('Description', this.assetForm.value.description);
    formData.append('QuantityAvailable', this.assetForm.value.quantityAvailable.toString());
    formData.append('MaxLoanDuration', this.assetForm.value.maxLoanDuration.toString());
    
    if (this.assetForm.value.imageFile) {
      formData.append('ImageFile', this.assetForm.value.imageFile);
    }

    const asset = await this.createAsset(formData);
    this.assets = [...this.assets, asset];
    this.filteredAssets = [...this.assets];
    this.closeCreateAssetModal();
    this.showToast('Asset created successfully', 'success');
  } catch (error) {
    console.error('Error creating asset:', error);
    this.showToast('Failed to create asset', 'danger');
  } finally {
    this.isCreatingAsset = false;
  }
}

  // Helper methods
  private darkenColor(color: string, percent: number): string {
    // Simplified color darkening - replace with a proper implementation if needed
    return color;
  }

  getOrderStatusColor(status: OrderStatus): string {
    switch (status) {
      case OrderStatus.Approved: return '#00aa55';
      case OrderStatus.Rejected: return '#cc0000';
      case OrderStatus.Cancelled: return '#666';
      default: return '#ff9500'; // Pending
    }
  }

  getOrderStatusIcon(status: OrderStatus): string {
    switch (status) {
      case OrderStatus.Approved: return 'checkmark-circle';
      case OrderStatus.Rejected: return 'close-circle';
      case OrderStatus.Cancelled: return 'trash';
      default: return 'time'; // Pending
    }
  }

  getOrderStatusBadge(status: OrderStatus): string {
    switch (status) {
      case OrderStatus.Approved: return 'success';
      case OrderStatus.Rejected: return 'danger';
      case OrderStatus.Cancelled: return 'medium';
      default: return 'warning'; // Pending
    }
  }

  viewMyRequests() {
    this.isConfirmationModalOpen = false;
    this.isRequestsModalOpen = true;
  }
  
openScanner() {
    // Implement scanner functionality
    console.log('Scanner opened');
  }

  openSearch() {
    // Implement search functionality
    console.log('Search opened');
  }

  editOrder(order: ProjectDayOrderResponseDto) {
    // Implement edit order functionality
    console.log('Edit order:', order);
  }

  // API Service Methods
  async getAllAssets(): Promise<ProjectDayAssetResponseDto[]> {
    const assets = await this.http.get<ProjectDayAssetResponseDto[]>(
      `${this.apiUrl}api/project-day-assets/assets`,
      { headers: this.getHeaders() }
    ).toPromise();
    return assets || [];
  }

  async getAssetById(id: number): Promise<ProjectDayAssetResponseDto | null> {
    const asset = await this.http.get<ProjectDayAssetResponseDto>(
      `${this.apiUrl}api/project-day-assets/assets/${id}`,
      { headers: this.getHeaders() }
    ).toPromise();
    return asset || null;
  }

  async createAsset(createDto: FormData): Promise<ProjectDayAssetResponseDto> {
    const asset = await this.http.post<ProjectDayAssetResponseDto>(
      `${this.apiUrl}api/project-day-assets/assets`,
      createDto,
      { headers: this.getHeaders() }
    ).toPromise();
    if (!asset) throw new Error('Failed to create asset');
    return asset;
  }

  async getCart(): Promise<ProjectDayCartResponseDto> {
    const cart = await this.http.get<ProjectDayCartResponseDto>(
      `${this.apiUrl}api/project-day-assets/carts`,
      { headers: this.getHeaders() }
    ).toPromise();
    return cart || { cartId: 0, items: [], totalItems: 0, totalDuration: 0 };
  }

  async addItemToCart(addDto: ProjectDayCartItemAddDto): Promise<ProjectDayCartItemDto> {
    const item = await this.http.post<ProjectDayCartItemDto>(
      `${this.apiUrl}api/project-day-assets/carts/items`,
      addDto,
      { headers: this.getHeaders() }
    ).toPromise();
    if (!item) throw new Error('Failed to add item to cart');
    return item;
  }

  async removeCartItem(itemId: number): Promise<void> {
    await this.http.delete<void>(
      `${this.apiUrl}api/project-day-assets/carts/items/${itemId}`,
      { headers: this.getHeaders() }
    ).toPromise();
  }
async checkout(createDto: ProjectDayOrderCreateDto): Promise<ProjectDayOrderResponseDto> {
  const payload = {
    ProjectName: createDto.projectName,
    Justification: createDto.justification,
    RequestDate: createDto.requestDate.toISOString()
  };

  try {
    const response = await this.http.post<ProjectDayOrderResponseDto>(
      `${this.apiUrl}api/project-day-assets/carts/checkout`,
      payload,
      { 
        headers: this.getHeaders(),
        observe: 'response'
      }
    ).toPromise();

    if (!response || !response.body) {
      throw new Error('Empty response from server');
    }

    return response.body;
  } catch (error) {
    console.error('Checkout error details:', error);
    
    // Extract more detailed error message if available
    let errorMessage = 'Failed to process checkout';
    if (typeof error === 'object' && error !== null && 'error' in error) {
      const errObj = (error as any).error;
      if (typeof errObj === 'string') {
        errorMessage = errObj;
      } else if (errObj && typeof errObj === 'object' && 'message' in errObj) {
        errorMessage = errObj.message;
      } else if (errObj && typeof errObj === 'object' && 'title' in errObj) {
        errorMessage = errObj.title;
      }
    }
    
    throw new Error(errorMessage);
  }
}

private getStableDate(): string {
  const date = new Date();
  date.setMilliseconds(0); // Remove milliseconds
  return date.toISOString();
}

async getAllOrders(): Promise<ProjectDayOrderResponseDto[]> {
  try {
    return await this.http.get<ProjectDayOrderResponseDto[]>(
      `${this.apiUrl}api/project-day-assets/orders`,
      { headers: this.getHeaders() }
    ).toPromise() || [];
  } catch (error) {
    console.error('Error fetching orders:', error);
    return [];
  }
}

async addToCartHandler(addDto: ProjectDayCartItemAddDto) {
  try {
    const item = await this.addItemToCart(addDto);
    this.cartItems = [...this.cartItems, item];
    this.showToast('Item added to cart', 'success');
  } catch (error) {
    console.error('Error adding to cart:', error);
    this.showToast('Failed to add item to cart', 'danger');
  }
}

async removeFromCartHandler(itemId: number) {
  try {
    await this.removeCartItem(itemId);
    this.cartItems = this.cartItems.filter(item => item.itemId !== itemId);
    this.showToast('Item removed from cart', 'success');
  } catch (error) {
    console.error('Error removing from cart:', error);
    this.showToast('Failed to remove item from cart', 'danger');
  }
}

// Add this method to your VaultPage class

private async getUserCapstoneGroupIdAsync(): Promise<string | null> {
  try {
    const currentUser = this.authService.getCurrentUser();
    if (!currentUser) {
      console.warn('No current user available');
      return null;
    }

    // If the user object already has capstoneGroupId property
    // You might need to add this property to your User interface
    return (currentUser as any).capstoneGroupId || null;

  } catch (error) {
    console.error('Error getting user capstone group ID:', error);
    return null;
  }
}




  async cancelOrderRequest(orderId: number): Promise<void> {
    await this.http.delete<void>(
      `${this.apiUrl}api/project-day-assets/orders/${orderId}`,
      { headers: this.getHeaders() }
    ).toPromise();
  }
  // Add these methods to your VaultPage class
getCartItemQuantity(assetId: number): number {
  const item = this.cartItems.find(i => i.assetId === assetId);
  return item ? item.quantity : 0;
}


// Open the status approval modal

openStatusApprovalModal(order?: ProjectDayOrderResponseDto) {
  if (!this.isAdmin) return;
  
  if (order) {
    this.statusApprovalOrder = order;
  } else {
    this.statusApprovalOrder = null;
  }
  
  this.statusUpdateRequest = { items: [] };
  
  if (this.statusApprovalOrder) {
    this.statusUpdateRequest.items = this.statusApprovalOrder.items.map(item => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      let collectionDate = item.collectionDate;
      if (collectionDate) {
        const date = new Date(collectionDate);
        if (date < today) {
          collectionDate = today.toISOString();
        }
      }
      
      return {
        itemId: item.id,
        status: item.status || 'Pending',
        rejectionReason: item.rejectionReason || '',
        collectionDate: collectionDate || '',
        collectionAddress: item.collectionAddress || ''
      };
    });
  }
  
  this.isStatusApprovalModalOpen = true;
}


getStatusBadgeColor(status: string | undefined): string {
  switch(status) {
    case 'Approved': return 'success';
    case 'Rejected': return 'danger';
    default: return 'warning';  // Handles both 'Pending' and undefined
  }
}

// Close the status approval modal
closeStatusApprovalModal() {
  this.isStatusApprovalModalOpen = false;
  this.statusApprovalOrder = null;
  this.statusUpdateRequest = { items: [] };
}

onStatusChange(item: OrderItemStatusUpdateDto) {
  // Clear fields when status changes
  if (item.status !== 'Rejected') {
    item.rejectionReason = '';
  }
  if (item.status !== 'Approved') {
    item.collectionDate = '';
    item.collectionAddress = '';
  }
}async submitStatusApproval() {
  if (!this.statusApprovalOrder) return;

  // Validate the payload before submitting
  if (!this.validateStatusUpdatePayload()) {
    return;
  }

  this.isSubmittingApproval = true;
  
  try {
    // Create payload with camelCase properties and string status values to match API schema
    const payload = {
      items: this.statusUpdateRequest.items.map(item => {
        return {
          itemId: item.itemId,
          status: item.status, // Keep as string ("Pending", "Approved", "Rejected")
          rejectionReason: item.status === 'Rejected' ? 
            (item.rejectionReason || '').trim() : null,
          collectionDate: item.status === 'Approved' && item.collectionDate ?
            this.formatDateForBackend(item.collectionDate) : null,
          collectionAddress: item.status === 'Approved' ? 
            (item.collectionAddress || '').trim() : null
        };
      })
    };

    console.log('Sending payload:', JSON.stringify(payload, null, 2));

    const response = await this.http.put(
      `${this.apiUrl}api/project-day-assets/orders/${this.statusApprovalOrder.orderId}/status`,
      payload,
      { 
        headers: this.getHeaders(),
        observe: 'response'
      }
    ).toPromise();

    console.log('Response:', response);

    // Reload data to get updated information
    await this.loadData();
    this.showToast('Status updated successfully!', 'success');
    this.closeStatusApprovalModal();
    
  } catch (error: any) {
    console.error('Full error:', error);
    
    let errorMessage = 'Failed to update status';
    
    if (error.status === 400 && error.error) {
      if (error.error.Errors && Array.isArray(error.error.Errors)) {
        errorMessage = error.error.Errors.join(', ');
      } else if (error.error.message) {
        errorMessage = error.error.message;
      } else if (typeof error.error === 'string') {
        errorMessage = error.error;
      }
    } else if (error.status === 500) {
      errorMessage = 'Server error occurred. Please check the data and try again.';
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    this.showToast(errorMessage, 'danger');
  } finally {
    this.isSubmittingApproval = false;
  }
}

// Helper method to format date for backend (ISO date format YYYY-MM-DD)
private formatDateForBackend(dateString: string): string {
  try {
    const date = new Date(dateString);
    // Return ISO date string (YYYY-MM-DD format)
    return date.toISOString().split('T')[0];
  } catch (error) {
    console.error('Date formatting error:', error);
    return dateString; // Return original if parsing fails
  }
}



// Add this new helper method
private convertStatusToString(status: string): string {
  switch(status) {
    case 'Pending': return 'Pending';
    case 'Approved': return 'Approved';
    case 'Rejected': return 'Rejected';
    default: return 'Pending';
  }
}

public convertStatusToNumber(status: string): number {
  switch (status) {
    case 'Pending': return 0;
    case 'Approved': return 1;
    case 'Rejected': return 2;
    default: return 0;
  }
}

public convertNumberToStatus(status: number | undefined | null): string {
  if (status === undefined || status === null) return 'Pending';
  
  switch (status) {
    case 0: return 'Pending';
    case 1: return 'Approved';
    case 2: return 'Rejected';
    default: return 'Pending';
  }
}

public formatErrors(error: any): string {
  if (!error.errors) return error.message || 'Unknown error';
  
  // Replace flatMap with compatible alternative
  const errorMessages: string[] = [];
  Object.values(error.errors).forEach((err: any) => {
    if (Array.isArray(err)) {
      errorMessages.push(...err);
    } else {
      errorMessages.push(err);
    }
  });
  
  return errorMessages.join(', ');
}
// Enhanced validation method
private validateStatusUpdatePayload(): boolean {
  let isValid = true;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  for (const item of this.statusUpdateRequest.items) {
    // Check required fields
    if (!item.itemId || !item.status) {
      this.showToast('Missing required fields for some items', 'warning');
      isValid = false;
      continue;
    }
    
    // Validate rejection reason for rejected items
    if (item.status === 'Rejected') {
      if (!item.rejectionReason || item.rejectionReason.trim() === '') {
        this.showToast(`Rejection reason is required for rejected items`, 'warning');
        isValid = false;
      }
    }
    
    // Validate approved items
    if (item.status === 'Approved') {
      if (!item.collectionDate) {
        this.showToast(`Collection date is required for approved items`, 'warning');
        isValid = false;
      } else {
        // Validate collection date is not in the past
        const collectionDate = new Date(item.collectionDate);
        if (collectionDate < today) {
          this.showToast(`Collection date cannot be in the past`, 'warning');
          isValid = false;
        }
      }
      
      if (!item.collectionAddress || item.collectionAddress.trim() === '') {
        this.showToast(`Collection address is required for approved items`, 'warning');
        isValid = false;
      }
    }
  }
  
  return isValid;
}

private prepareStatusUpdatePayload(): any {
  return {
    Items: this.statusUpdateRequest.items.map(item => ({
      ItemId: item.itemId,
      Status: this.convertStatusToNumber(item.status),
      RejectionReason: item.status === 'Rejected' ? 
        (item.rejectionReason || '').trim() : null,
      CollectionDate: item.status === 'Approved' ? 
        item.collectionDate : null,
      CollectionAddress: item.status === 'Approved' ? 
        (item.collectionAddress || '').trim() : null
    }))
  };
}




getItemAssetId(itemId: number): number {
  if (!this.statusApprovalOrder) return 0;
  const item = this.statusApprovalOrder.items.find(i => i.id === itemId);
  return item ? item.assetId : 0;
}

trackByItemId(index: number, item: any) {
  return item.itemId;
}

// Add this method to your VaultPage class
async openAdminRequestsModal() {
  if (!this.isAdmin) return;
  
  // First open the requests modal
  this.isRequestsModalOpen = true;
  
  // Reload orders using the standard method
  this.orders = await this.getAllOrders();
}

getTomorrowDate(): string {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0); // Start of day
  return tomorrow.toISOString();
}






}