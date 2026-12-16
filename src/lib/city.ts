import { redirect } from "next/navigation";
import { getCity, type City } from "./db";

/** City pages need a known city in the URL; without one, the visitor goes back to the chat to pick it. */
export async function requireCity(searchParams: Promise<{ city?: string }>): Promise<City> {
  const { city: slug } = await searchParams;
  const city = typeof slug === "string" ? getCity(slug) : null;
  if (!city) redirect("/");
  return city;
}
