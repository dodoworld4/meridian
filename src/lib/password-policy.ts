const specialCharacter = new RegExp("[\\p{P}\\p{S}]", "u");

export function hasSpecialPasswordCharacter(value: string): boolean {
  return specialCharacter.test(value);
}
