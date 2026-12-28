import { redirect } from 'next/navigation'

// Reviews are written on the movie page now. Old links still work.
export default async function NewReviewPage({ searchParams }) {
  const { movie } = await searchParams
  redirect(/^\d+$/.test(movie ?? '') ? `/movie/${movie}` : '/search')
}
