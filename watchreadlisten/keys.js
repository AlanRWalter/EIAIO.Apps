// Where the person's own keys for web services are kept: this browser only, for this site. An empty key is forgotten.
export const keys = {
  load: at => localStorage.getItem(at),
  save: (at, value) => value ? localStorage.setItem(at, value) : localStorage.removeItem(at)
};
