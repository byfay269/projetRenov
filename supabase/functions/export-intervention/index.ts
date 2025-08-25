// @deno-types="npm:@types/node@20.11.5"
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.39.7";
import { XLSX } from "npm:xlsx@0.18.5";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { 
      status: 204,
      headers: {
        ...corsHeaders,
        "Content-Length": "0",
      }
    });
  }

  try {
    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !supabaseKey) {
      throw new Error("Missing Supabase configuration");
    }

    const supabaseClient = createClient(supabaseUrl, supabaseKey);

    // Verify authorization
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Missing authorization header");
    }

    // Get intervention ID from request body
    const { id } = await req.json().catch(() => ({}));
    if (!id) {
      throw new Error("Missing intervention ID");
    }

    // Fetch intervention details with error handling
    const { data: intervention, error: interventionError } = await supabaseClient
      .from("interventions")
      .select(`
        *,
        technician:profiles!interventions_technician_id_fkey(first_name, last_name),
        manager:profiles!interventions_manager_id_fkey(first_name, last_name),
        photos(*)
      `)
      .eq("id", id)
      .single();

    if (interventionError) {
      console.error("Database error:", interventionError);
      throw new Error(`Failed to fetch intervention: ${interventionError.message}`);
    }

    if (!intervention) {
      throw new Error("Intervention not found");
    }

    // Create workbook with error handling
    try {
      const wb = XLSX.utils.book_new();

      // Create intervention details worksheet
      const interventionDetails = {
        "Titre": intervention.title,
        "Description": intervention.description,
        "Status": intervention.status,
        "Client": intervention.client_name,
        "Téléphone": intervention.client_phone || "Non renseigné",
        "Adresse": intervention.location,
        "Technicien": intervention.technician 
          ? `${intervention.technician.first_name} ${intervention.technician.last_name}`
          : "Non assigné",
        "Manager": `${intervention.manager.first_name} ${intervention.manager.last_name}`,
        "Date de création": new Date(intervention.created_at).toLocaleString("fr-FR"),
        "Date de début": intervention.started_at 
          ? new Date(intervention.started_at).toLocaleString("fr-FR")
          : "Non commencée",
        "Date de fin": intervention.completed_at
          ? new Date(intervention.completed_at).toLocaleString("fr-FR")
          : "Non terminée",
        "Notes": intervention.notes || "Aucune note"
      };

      const wsDetails = XLSX.utils.json_to_sheet([interventionDetails], {
        header: Object.keys(interventionDetails)
      });

      XLSX.utils.book_append_sheet(wb, wsDetails, "Détails");

      // Create photos worksheet
      if (intervention.photos && intervention.photos.length > 0) {
        const photosData = intervention.photos.map((photo: any) => ({
          "Date": new Date(photo.created_at).toLocaleString("fr-FR"),
          "Étape": photo.stage || "Non spécifié",
          "Description": photo.caption || "Aucune description",
          "URL": photo.storage_path
        }));

        const wsPhotos = XLSX.utils.json_to_sheet(photosData);
        XLSX.utils.book_append_sheet(wb, wsPhotos, "Photos");
      }

      // Generate Excel file
      const excelBuffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

      return new Response(excelBuffer, {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="intervention-${id}.xlsx"`
        }
      });
    } catch (xlsxError) {
      console.error("Excel generation error:", xlsxError);
      throw new Error(`Failed to generate Excel file: ${xlsxError.message}`);
    }
  } catch (error) {
    console.error("Error in export-intervention:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : "An unexpected error occurred" 
      }),
      {
        status: 400,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json"
        }
      }
    );
  }
});