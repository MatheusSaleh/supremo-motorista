// Escritório do Josué: geometria e coordenadas (geometry), sala montada (build) e pose sentada (desk-pose),
// compartilhados entre o jogo e a vitrine.
export * from './geometry';
export { buildOffice, type Office, type OfficeOptions, type OfficeScreen, type OfficeScreens } from './build';
export { fitDeskPose, keyboardContact } from './desk-pose';
