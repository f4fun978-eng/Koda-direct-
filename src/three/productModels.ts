import type * as THREE from 'three';
import type { CategoryId } from '../types/store';
import {
  type BuildContext,
  annotateExplodeMetadata,
  applyExplodeAmount,
  disposeObject3D,
  disposeSharedTextures,
  enableShadows,
} from './modelUtils';
import {
  buildBabyKids,
  buildBeautyGrooming,
  buildFoodBeverages,
  buildHealthPersonalCare,
  buildHomeKitchen,
} from './livingModels';
import {
  buildFashionAccessories,
  buildPetCare,
  buildSportsFitness,
  buildStationeryOffice,
} from './everydayModels';
import { buildElectronicAccessories } from './techGadgetsModel';

export { applyExplodeAmount, disposeObject3D, disposeSharedTextures };

export function buildDepartmentShowcaseModel(
  categoryId: CategoryId,
  isSoftwareGl: boolean,
  maxAnisotropy: number,
  sharedTextures?: Map<string, unknown>
): { group: THREE.Group; textures: THREE.Texture[] } {
  const textures: THREE.Texture[] = [];
  const ctx: BuildContext = { isSoftwareGl, maxAnisotropy, textures, sharedTextures };

  let group: THREE.Group;
  switch (categoryId) {
    case 'health-personal-care':
      group = buildHealthPersonalCare(ctx);
      break;
    case 'food-beverages':
      group = buildFoodBeverages(ctx);
      break;
    case 'home-kitchen':
      group = buildHomeKitchen(ctx);
      break;
    case 'beauty-grooming':
      group = buildBeautyGrooming(ctx);
      break;
    case 'baby-kids':
      group = buildBabyKids(ctx);
      break;
    case 'stationery-office':
      group = buildStationeryOffice(ctx);
      break;
    case 'electronic-accessories':
      group = buildElectronicAccessories(ctx);
      break;
    case 'fashion-accessories':
      group = buildFashionAccessories(ctx);
      break;
    case 'sports-fitness':
      group = buildSportsFitness(ctx);
      break;
    case 'pet-care':
      group = buildPetCare(ctx);
      break;
    default:
      group = buildElectronicAccessories(ctx);
  }

  annotateExplodeMetadata(group);
  enableShadows(group, !isSoftwareGl);
  return { group, textures };
}
