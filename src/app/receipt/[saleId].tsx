import { useLocalSearchParams } from "expo-router";
import { ReceiptScreen } from "@/features/receipts/ReceiptScreen";

export default function ReceiptRoute() {
  const { saleId } = useLocalSearchParams<{ saleId: string }>();
  return <ReceiptScreen saleId={saleId} />;
}
