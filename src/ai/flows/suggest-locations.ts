// src/ai/flows/suggest-locations.ts
'use server';
/**
 * @fileOverview A flow to suggest the top 3 most likely work locations based on the user's location history.
 *
 * - suggestLocations - A function that suggests locations.
 * - SuggestLocationsInput - The input type for the suggestLocations function.
 * - SuggestLocationsOutput - The return type for the suggestLocations function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const SuggestLocationsInputSchema = z.object({
  locationHistory: z
    .string()
    .describe(
      'A JSON string representing the user\'s location history, including latitude, longitude, and timestamps.'
    ),
});
export type SuggestLocationsInput = z.infer<typeof SuggestLocationsInputSchema>;

const SuggestLocationsOutputSchema = z.object({
  suggestedLocations: z
    .array(
      z.object({
        latitude: z.number().describe('The latitude of the suggested location.'),
        longitude: z.number().describe('The longitude of the suggested location.'),
        description: z
          .string()
          .describe('A human-readable description of the suggested location.'),
      })
    )
    .describe('The top 3 most likely work locations based on location history.'),
});
export type SuggestLocationsOutput = z.infer<typeof SuggestLocationsOutputSchema>;

export async function suggestLocations(input: SuggestLocationsInput): Promise<SuggestLocationsOutput> {
  return suggestLocationsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'suggestLocationsPrompt',
  input: {schema: SuggestLocationsInputSchema},
  output: {schema: SuggestLocationsOutputSchema},
  prompt: `You are an AI assistant that suggests the top 3 most likely work locations based on a user's location history.

  Analyze the following location history data (JSON string) and identify the 3 most frequent locations where the user has spent a significant amount of time. Provide the latitude, longitude, and a brief description for each location.

  Location History:
  {{locationHistory}}

  Format your response as a JSON object with a 'suggestedLocations' array. Each object in the array should have 'latitude', 'longitude', and 'description' keys.
  `,
});

const suggestLocationsFlow = ai.defineFlow(
  {
    name: 'suggestLocationsFlow',
    inputSchema: SuggestLocationsInputSchema,
    outputSchema: SuggestLocationsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
