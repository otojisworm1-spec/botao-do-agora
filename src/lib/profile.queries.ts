import { queryOptions } from "@tanstack/react-query";
import { getProfile } from "@/lib/activities.functions";

export const profQO = queryOptions({
  queryKey: ["profile"],
  queryFn: () => getProfile(),
});
