// Escritório do Josué: geometria e coordenadas (geometry), sala montada (build), pose sentada (desk-pose), o
// personagem à mesa (character) e as telas (screens), compartilhados entre o jogo e a vitrine; live é só do jogo.
export * from './geometry';
export { buildOffice, type Office, type OfficeOptions, type OfficeScreen, type OfficeScreens } from './build';
export { fitDeskPose, keyboardContact } from './desk-pose';
export { OfficeLive, type OfficeSite, type ClockReading } from './live';
