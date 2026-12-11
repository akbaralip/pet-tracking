export interface ProductCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string | null;
  display_order: number;
  product_count: number;
}

export interface ChainColor {
  id: string;
  name: string;
  slug: string;
  hex_code: string;
  secondary_hex_code: string;
  swatch_image: string | null;
  additional_price: string;
}

export interface Material {
  id: string;
  name: string;
  slug: string;
  description: string;
  additional_price: string;
}

export interface SizeOption {
  id: string;
  code: string;
  label: string;
  neck_min_cm: string | null;
  neck_max_cm: string | null;
  chain_length_cm: string | null;
  fit_guidance: string;
  additional_price: string;
}

export interface ChainModel {
  id: string;
  name: string;
  slug: string;
  description: string;
  preview_image: string | null;
  overlay_image: string | null;
  default_overlay_config: Record<string, unknown>;
  additional_price: string;
}

export interface LocketDesign {
  id: string;
  name: string;
  slug: string;
  description: string;
  preview_image: string | null;
  overlay_image: string | null;
  supports_engraving: boolean;
  max_engraving_chars: number;
  is_qr_enabled: boolean;
  additional_price: string;
  engraving_price: string;
}

export interface ProductImage {
  id: string;
  image: string;
  alt_text: string;
  is_primary: boolean;
  display_order: number;
}

export interface ProductVariant {
  id: string;
  sku: string;
  color: ChainColor | null;
  material: Material | null;
  size: SizeOption | null;
  price_override: string | null;
  available_stock: number;
  is_active: boolean;
}

export interface ProductDetail extends ProductListItem {
  description: string;
  images: ProductImage[];
  variants: ProductVariant[];
  available_chain_models: ChainModel[];
  available_lockets: LocketDesign[];
  available_materials: Material[];
  available_sizes: SizeOption[];
}

export interface PriceCalculationPayload {
  variant_id?: string | null;
  color_id?: string | null;
  chain_model_id?: string | null;
  locket_design_id?: string | null;
  material_id?: string | null;
  size_id?: string | null;
  engraving_pet_name?: string;
  engraving_text?: string;
  quantity?: number;
}

export interface PriceBreakdownLineItem {
  key: string;
  label: string;
  amount: string;
}

export interface PriceBreakdown {
  base_price: string;
  color_price: string;
  material_price: string;
  size_price: string;
  chain_model_price: string;
  locket_price: string;
  engraving_price: string;
  unit_price: string;
  total_price: string;
  line_items: PriceBreakdownLineItem[];
}

export interface PriceCalculationResponse {
  product_id: string;
  variant_id: string | null;
  sku: string | null;
  available_stock: number;
  in_stock: boolean;
  unavailable_reason: string;
  is_qr_enabled: boolean;
  qr_available_count: number | null;
  qr_in_stock: boolean;
  unit_price: string;
  quantity: number;
  total_price: string;
  breakdown: PriceBreakdown;
}

export interface TryOnLayerTransform {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  visible: boolean;
}

export interface TryOnTransformState {
  photoZoom: number;
  chain: TryOnLayerTransform;
  locket: TryOnLayerTransform;
  sourcePetId?: string | null;
  sourcePhotoUrl?: string | null;
}

export interface SaveCustomizationPayload {
  product_id: string;
  variant_id?: string | null;
  color_id?: string | null;
  chain_model_id?: string | null;
  locket_design_id?: string | null;
  material_id?: string | null;
  size_id?: string | null;
  engraving_pet_name?: string;
  engraving_text?: string;
  try_on_source_image?: File | null;
  try_on_preview_image?: File | null;
  try_on_transform?: TryOnTransformState | Record<string, unknown>;
}

export interface ProductCustomization {
  id: string;
  product_slug: string;
  product_name: string;
  variant: string | null;
  color: ChainColor | null;
  chain_model: ChainModel | null;
  locket_design: LocketDesign | null;
  material: Material | null;
  size: SizeOption | null;
  engraving_pet_name: string;
  engraving_text: string;
  try_on_source_image: string | null;
  try_on_preview_image: string | null;
  try_on_transform: Record<string, unknown>;
  calculated_price: string;
  price_breakdown: PriceBreakdown;
  created_at: string;
  updated_at: string;
}

export interface ShopFiltersMeta {
  categories: ProductCategory[];
  colors: ChainColor[];
  materials: Material[];
  sizes: SizeOption[];
  price_range: {
    min: string;
    max: string;
  };
}

export interface ProductListItem {
  id: string;
  name: string;
  slug: string;
  product_type: string;
  product_type_display: string;
  category: ProductCategory;
  short_description: string;
  base_price: string;
  starting_price: string;
  is_customizable: boolean;
  supports_virtual_try_on: boolean;
  is_qr_enabled: boolean;
  popularity_score: number;
  primary_image: string | null;
  available_colors: ChainColor[];
  in_stock: boolean;
  created_at: string;
}

export interface PaginatedProductsResponse {
  count: number;
  total_pages: number;
  current_page: number;
  page_size: number;
  next: string | null;
  previous: string | null;
  results: ProductListItem[];
}

export type ProductSortOption = 'newest' | 'price_asc' | 'price_desc' | 'popular';

export interface ProductQueryParams {
  page?: number;
  page_size?: number;
  search?: string;
  category?: string;
  color?: string;
  material?: string;
  size?: string;
  min_price?: string;
  max_price?: string;
  in_stock?: boolean;
  customizable?: boolean;
  qr_enabled?: boolean;
  sort?: ProductSortOption;
}

export const SORT_OPTIONS: Array<{ value: ProductSortOption; label: string }> = [
  { value: 'newest', label: 'Newest Arrivals' },
  { value: 'popular', label: 'Popular Products' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
];
