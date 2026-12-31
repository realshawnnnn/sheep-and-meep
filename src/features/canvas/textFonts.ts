import { Caveat_400Regular } from '@expo-google-fonts/caveat/400Regular';
import { PatrickHand_400Regular } from '@expo-google-fonts/patrick-hand/400Regular';
import { Kalam_400Regular } from '@expo-google-fonts/kalam/400Regular';
import { DancingScript_400Regular } from '@expo-google-fonts/dancing-script/400Regular';
import { Pacifico_400Regular } from '@expo-google-fonts/pacifico/400Regular';
import { Sacramento_400Regular } from '@expo-google-fonts/sacramento/400Regular';
import { SpecialElite_400Regular } from '@expo-google-fonts/special-elite/400Regular';
import { CourierPrime_400Regular } from '@expo-google-fonts/courier-prime/400Regular';
import { CutiveMono_400Regular } from '@expo-google-fonts/cutive-mono/400Regular';
import { PlayfairDisplay_400Regular } from '@expo-google-fonts/playfair-display/400Regular';
import { Lora_400Regular } from '@expo-google-fonts/lora/400Regular';
import { Fraunces_400Regular } from '@expo-google-fonts/fraunces/400Regular';
import { Fredoka_400Regular } from '@expo-google-fonts/fredoka/400Regular';
import { Chewy_400Regular } from '@expo-google-fonts/chewy/400Regular';
import { PermanentMarker_400Regular } from '@expo-google-fonts/permanent-marker/400Regular';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';

export const scrapbookFonts = {
  'Caveat': Caveat_400Regular,
  'Patrick Hand': PatrickHand_400Regular,
  'Kalam': Kalam_400Regular,
  'Dancing Script': DancingScript_400Regular,
  'Pacifico': Pacifico_400Regular,
  'Sacramento': Sacramento_400Regular,
  'Special Elite': SpecialElite_400Regular,
  'Courier Prime': CourierPrime_400Regular,
  'Cutive Mono': CutiveMono_400Regular,
  'Playfair Display': PlayfairDisplay_400Regular,
  'Lora': Lora_400Regular,
  'Fraunces': Fraunces_400Regular,
  'Fredoka': Fredoka_400Regular,
  'Chewy': Chewy_400Regular,
  'Permanent Marker': PermanentMarker_400Regular,
  'Inter': Inter_400Regular,
};

export const systemFonts = ['System', 'Avenir Next', 'Georgia', 'Snell Roundhand', 'Courier New'];
export const textFonts = [...systemFonts, ...Object.keys(scrapbookFonts)];
