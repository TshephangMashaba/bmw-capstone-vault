export interface CreateAssetDto {
  assetName: string;
  assetDescription: string;
  serialNumber: string;
  assignedToId?: string;
  assetTypeId: number;
  assetStatusId: number;
  imageFile?: File;
}

export interface UpdateAssetDto {
  assetName?: string;
  assetDescription?: string;
  serialNumber?: string;
  assignedToId?: string;
  assetTypeId?: number;
  assetStatusId?: number;
  imageFile?: File;
}

export interface AssetResponseDto {
  assetId: number;
  assetName: string;
  assetDescription: string;
  serialNumber: string;
  assetTag: string;
  imagePath?: string;
  qrCodeImagePath: string;
  assignedTo?: string;
  assignedBy: string;
  assetType: string;
  assetStatus: string;
  createdAt: string;
  assetUrl: string;
}

export interface AssetEvaluationDto {
  evaluationName: string;
  evaluationDescription?: string;
  assetConditionId: number;
  imageFile?: File;
}

export interface AssetEvaluationResponseDto {
  assetEvaluationId: number;
  evaluationName: string;
  evaluationDescription?: string;
  evaluationDate: string;
  condition: string;
  evaluatedBy: string;
  imagePath?: string;
}

export interface AssignAssetDto {
  userId: string;
}