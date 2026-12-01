import BenefitCards from "@/components/features/home/BenefitCards";
import { getHighlights } from "base/services/homeHighlights.service";

export default async function ProductAssurance() {
  const { cards } = await getHighlights();
  return <BenefitCards cards={cards.filter(card => card.showOnProduct !== false)} />;
}
