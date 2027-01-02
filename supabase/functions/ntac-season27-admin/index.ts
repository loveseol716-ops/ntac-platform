import { createClient } from "npm:@supabase/supabase-js@2.112.0";
import { seasonAdminHandler } from "./handler.mjs";
Deno.serve(seasonAdminHandler(createClient, (key: string) => Deno.env.get(key)));
