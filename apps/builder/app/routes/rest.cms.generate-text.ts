import { json, type ActionFunctionArgs } from "@remix-run/server-runtime";
import { z } from "zod";
import env from "~/env/env.server";
import { authorizeApiProject } from "~/services/api-auth.server";
import {
  assetRestErrorResponse,
  assetRestMethodNotAllowed,
  getAssetRestProjectId,
  readAssetRestJson,
} from "~/services/asset-rest.server";
import { privateNoStoreResponseHeaders } from "~/services/cache-control.server";
import { preventCrossOriginCookie } from "~/services/no-cross-origin-cookie";
import { generateCmsText } from "~/shared/openrouter/openrouter.server";

const requestSchema = z.object({
  title: z.string().max(300).optional(),
  category: z.string().max(200).optional(),
  tags: z.string().max(500).optional(),
  notes: z.string().max(4000).optional(),
});

export const loader = async () =>
  assetRestMethodNotAllowed([{ method: "post" }]);

export const action = async ({ request }: ActionFunctionArgs) => {
  preventCrossOriginCookie(request);
  if (request.method.toLowerCase() !== "post") {
    return assetRestMethodNotAllowed([{ method: "post" }]);
  }
  try {
    const projectId = getAssetRestProjectId(request);
    await authorizeApiProject(request, projectId, "edit");
    const input = requestSchema.parse(await readAssetRestJson(request));
    const apiKey = env.OPENROUTER_API_KEY?.trim() ?? "";
    if (apiKey === "") {
      return json(
        { message: "Set OPENROUTER_API_KEY on the builder." },
        { status: 503, headers: privateNoStoreResponseHeaders }
      );
    }
    const generated = await generateCmsText({
      apiKey,
      model: env.OPENROUTER_MODEL,
      input,
    });
    return json(generated, { headers: privateNoStoreResponseHeaders });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("OpenRouter")) {
      return json(
        { message: error.message },
        { status: 502, headers: privateNoStoreResponseHeaders }
      );
    }
    return assetRestErrorResponse(error);
  }
};
