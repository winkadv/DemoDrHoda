import { pageCount } from "@/lib/pagination";

/** Reviews per results page (plan v0.5, decision 4). */
export const RESULTS_PAGE_SIZE = 10;
/** Before/after images per results page; the homepage slider holds them all. */
export const IMAGES_PAGE_SIZE = 12;

/** Pages of /results: whichever list is longer decides. */
export const resultsPages = (reviews: number, images: number) => Math.max(pageCount(reviews, RESULTS_PAGE_SIZE), pageCount(images, IMAGES_PAGE_SIZE));
