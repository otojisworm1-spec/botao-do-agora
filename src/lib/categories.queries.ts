import { queryOptions } from "@tanstack/react-query";
import { listCategories } from "@/lib/activities.functions";

export const catsQO = queryOptions({
  queryKey: ["categories"],
  queryFn: () => listCategories(),
});
