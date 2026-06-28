"use client";

import { useRef } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import { FreeMode, Mousewheel, A11y } from "swiper/modules";
import type { Swiper as SwiperClass } from "swiper/types";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";
import "swiper/css";
import "swiper/css/free-mode";
import type { Product } from "@/lib/types";
import ProductCard from "./ProductCard";

interface ProductCarouselProps {
  products: Product[];
}

/** Horizontal, free-mode product rail with custom navigation arrows. */
export default function ProductCarousel({ products }: ProductCarouselProps) {
  const swiperRef = useRef<SwiperClass | null>(null);

  return (
    <div className="relative">
      <Swiper
        modules={[FreeMode, Mousewheel, A11y]}
        onSwiper={(s) => (swiperRef.current = s)}
        freeMode
        grabCursor
        slidesPerView={1.25}
        spaceBetween={16}
        breakpoints={{
          640: { slidesPerView: 2.2, spaceBetween: 20 },
          1024: { slidesPerView: 3.2, spaceBetween: 24 },
          1280: { slidesPerView: 4, spaceBetween: 28 },
        }}
        className="!overflow-visible"
      >
        {products.map((p, i) => (
          <SwiperSlide key={p.id} className="h-auto">
            <ProductCard product={p} index={i} />
          </SwiperSlide>
        ))}
      </Swiper>

      <div className="mt-8 flex items-center gap-3">
        <button
          onClick={() => swiperRef.current?.slidePrev()}
          aria-label="Previous"
          data-cursor=""
          className="grid h-12 w-12 place-items-center rounded-full border border-white/20 text-cream transition-colors hover:bg-cream hover:text-noir"
        >
          <FiArrowLeft />
        </button>
        <button
          onClick={() => swiperRef.current?.slideNext()}
          aria-label="Next"
          data-cursor=""
          className="grid h-12 w-12 place-items-center rounded-full border border-white/20 text-cream transition-colors hover:bg-cream hover:text-noir"
        >
          <FiArrowRight />
        </button>
      </div>
    </div>
  );
}
