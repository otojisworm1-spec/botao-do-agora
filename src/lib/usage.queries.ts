import { queryOptions } from "@tanstack/react-query";
import { getActivityUsage } from "@/lib/activities.functions";

export const usageQO = queryOptions({
  queryKey: ["activity-usage"],
  queryFn: () => getActivityUsage(),
});
