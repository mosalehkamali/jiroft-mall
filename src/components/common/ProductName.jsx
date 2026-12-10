import { splitProductName } from "@/lib/productName";

/**
 * A product name in one line: the Persian part, then the Latin part isolated as LTR
 * inline (<bdi>), so "Pro Staff (2024)" keeps its parentheses and word order inside
 * the RTL heading. It used to be split into two stacked lines on the product page
 * and the cards.
 */
export default function ProductName({ name }) {
  const { farsi, english } = splitProductName(name);
  return (
    <>
      {farsi}
      {farsi && english ? " " : null}
      {english ? <bdi dir="ltr">{english}</bdi> : null}
    </>
  );
}
