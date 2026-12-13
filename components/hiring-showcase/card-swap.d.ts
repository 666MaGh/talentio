import type { ForwardRefExoticComponent, ReactNode, RefAttributes } from "react";

export type CardSwapControls = {
  next: () => void;
  previous: () => void;
  goTo: (index: number) => void;
};

type CardSwapProps = {
  children: ReactNode;
  label: string;
  width: number;
  height: number;
  cardDistance: number;
  verticalDistance: number;
  depth: number;
  skewAmount: number;
  visibleCards: number;
  hoverSpread: number;
  cardRadius: number;
  autoplay: boolean;
  onCardClick: (index: number) => void;
  onChange: (index: number) => void;
};

declare const CardSwap: ForwardRefExoticComponent<CardSwapProps & RefAttributes<CardSwapControls>>;
export default CardSwap;
