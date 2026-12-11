import type {
  ChainColor,
  ChainModel,
  LocketDesign,
  Material,
  PriceBreakdown,
  SizeOption,
} from './shop';

export interface CartItem {
  id: string;
  product_id: string;
  product_slug: string;
  product_name: string;
  product_image: string | null;
  customization_id: string | null;
  try_on_preview_image: string | null;
  variant_id: string | null;
  sku: string | null;
  color: ChainColor | null;
  chain_model: ChainModel | null;
  locket_design: LocketDesign | null;
  material: Material | null;
  size: SizeOption | null;
  engraving_pet_name: string;
  engraving_text: string;
  quantity: number;
  unit_price: string;
  line_total: string;
  price_breakdown: PriceBreakdown;
  in_stock: boolean;
  available_stock: number;
  is_qr_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface Cart {
  id: string;
  items: CartItem[];
  total_items: number;
  subtotal: string;
  updated_at: string;
}

export interface AddToCartPayload {
  product_id: string;
  customization_id?: string | null;
  variant_id?: string | null;
  color_id?: string | null;
  chain_model_id?: string | null;
  locket_design_id?: string | null;
  material_id?: string | null;
  size_id?: string | null;
  engraving_pet_name?: string;
  engraving_text?: string;
  quantity: number;
}
