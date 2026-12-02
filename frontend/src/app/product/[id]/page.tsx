import { notFound } from "next/navigation";
import { getCard, getIndex, isDemo } from "@/lib/api";
import { PRODUCT_IDS } from "@/lib/products";
import type { ProductId } from "@/lib/types";
import { ProductView } from "@/views/ProductView";

export function generateStaticParams() {
  return PRODUCT_IDS.map((id) => ({ id }));
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!PRODUCT_IDS.includes(id as ProductId)) notFound();
  const product = id as ProductId;
  const rows = await getIndex(product);
  const latest = rows[rows.length - 1];
  const card = await getCard(product, latest.week);
  return <ProductView product={product} rows={rows} card={card} demo={isDemo} />;
}
