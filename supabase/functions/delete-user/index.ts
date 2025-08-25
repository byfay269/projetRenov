// Import des modules nécessaires
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*", // Remplacer "*" par "http://localhost:5174" si tu veux limiter
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req) => {
  // Gérer les requêtes OPTIONS pour CORS
  if (req.method === "OPTIONS") {
    return new Response(null, { 
      status: 204,
      headers: corsHeaders,
    });
  }

  try {
    // Récupérer l'ID utilisateur du corps de la requête
    const { user_id } = await req.json();

    if (!user_id) {
      return new Response("Missing user_id", { status: 400 });
    }

    // Clé et URL de Supabase (utilise les variables d'environnement)
    const adminKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const projectUrl = Deno.env.get("SUPABASE_PROJECT_URL");

    if (!adminKey || !projectUrl) {
      return new Response("Missing environment configuration", { status: 500 });
    }

    // Suppression de l'utilisateur dans Supabase Auth
    const response = await fetch(`${projectUrl}/auth/v1/admin/users/${user_id}`, {
      method: "DELETE",
      headers: {
        apikey: adminKey,
        Authorization: `Bearer ${adminKey}`,
      },
    });

    if (!response.ok) {
      const errText = await response.text();
      return new Response(`Failed to delete user: ${errText}`, { status: 500 });
    }

    // Retourner une réponse de succès
    return new Response(JSON.stringify({ message: "User deleted successfully" }), {
      headers: { "Content-Type": "application/json", ...corsHeaders },
      status: 200,
    });
  } catch (error) {
    // Gérer les erreurs
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { "Content-Type": "application/json", ...corsHeaders },
      status: 400,
    });
  }
});
