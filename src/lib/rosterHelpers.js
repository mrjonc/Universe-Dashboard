import { supabase } from "./supabaseClient.js";

const BRAND_ORDER = ["raw", "nxt", "smackdown"];

export function sortBrands(brands = []) {
  return [...brands].sort((a, b) => {
    const nameA = a.name.toLowerCase();
    const nameB = b.name.toLowerCase();
    const indexA = BRAND_ORDER.findIndex((bName) => nameA.includes(bName));
    const indexB = BRAND_ORDER.findIndex((bName) => nameB.includes(bName));

    if (indexA !== -1 && indexB !== -1) return indexA - indexB;
    if (indexA !== -1) return -1;
    if (indexB !== -1) return 1;
    return nameA.localeCompare(nameB);
  });
}

export function groupItemsByBrand(sortedBrands, items, getBrandId) {
  return sortedBrands.reduce((acc, brand) => {
    acc[brand.id] = {
      brandInfo: brand,
      items: items.filter(
        (item) => String(getBrandId(item)) === String(brand.id),
      ),
    };
    return acc;
  }, {});
}

export async function getTagTeams() {
  const { data, error } = await supabase
    .from("tag_teams")
    .select(
      "id, name, image_url, brands (id, name, image_url), tag_team_members (superstars (id, name, image_url))",
    );

  if (error) throw error;

  return data.map((team) => ({
    id: team.id,
    name: team.name,
    image_url: team.image_url,
    brand: team.brands,
    members: team.tag_team_members.map((member) => member.superstars),
  }));
}
