const iconPaths = {
  activity: "M4 12h4l2-7 4 14 2-7h4",
  arrow: "m9 18 6-6-6-6",
  box: "m21 8-9 5-9-5 9-5 9 5Zm-18 0v8l9 5 9-5V8M12 13v8",
  briefcase: "M9 7V5h6v2m-11 0h16v12H4V7Zm0 5h16M9 12v2m6-2v2",
  check: "m5 12 4 4L19 6",
  chevron: "m8 10 4 4 4-4",
  clipboard: "M9 5h6m-7 0H6v16h12V5h-2M9 3h6v4H9V3Zm2 9h4m-4 4h4",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-15v5l3 2",
  dashboard: "M4 13h6V4H4v9Zm10 7h6v-9h-6v9ZM4 20h6v-3H4v3Zm10-13h6V4h-6v3Z",
  edit: "m4 20 4.2-1 10.9-10.9a2.1 2.1 0 0 0-3-3L5.2 16 4 20Zm10.5-13.5 3 3",
  headphones:
    "M4 14v-2a8 8 0 0 1 16 0v2m-16 0h4v6H6a2 2 0 0 1-2-2v-4Zm16 0h-4v6h2a2 2 0 0 0 2-2v-4Z",
  logout: "M10 5H5v14h5m4-4 4-3-4-3m4 3H9",
  menu: "M4 7h16M4 12h16M4 17h16",
  monitor: "M3 4h18v13H3V4Zm5 17h8m-4-4v4",
  package: "m4 7 8-4 8 4-8 4-8-4Zm0 0v10l8 4 8-4V7m-8 4v10",
  plus: "M12 5v14M5 12h14",
  search: "m21 21-4.4-4.4m2.4-5.1a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z",
  settings:
    "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm0-12v2m0 13v2m8.5-8.5h-2m-13 0h-2m15.7-6.2-1.4 1.4M6.2 17.8l-1.4 1.4m14.4 0-1.4-1.4M6.2 6.2 4.8 4.8",
  smartphone: "M7 2h10v20H7V2Zm4 16h2",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0",
  users:
    "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0m1-9a3 3 0 1 0 0-6m1 9a6 6 0 0 1 4 6",
  x: "M6 6l12 12M18 6 6 18",
}

function icon(name, size = 20) {
  return `<svg aria-hidden="true" class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none"><path d="${iconPaths[name] || iconPaths.activity}"></path></svg>`
}

export { icon }
