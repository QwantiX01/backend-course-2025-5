const { program } = require("commander");
const http = require("http")
const fs = require("fs")
const path = require("path")

const isValidIpAddress = (address) => {
  const ipRegex = /^(((?!25?[6-9])[12]\d|[1-9])?\d\.?\b){4}$/;
  return ipRegex.test(address);
};

const isValidPort = (port) => {
  const numberPort = Number(port);
  return numberPort !== NaN && numberPort >= 0 && numberPort <= 65535;
};

const commands = [
  {
    flags: "-h, --host <address>",
    description: "IP address or host for the HTTP server.",
    errorMessage: null,
    optional: false, // TODO: true
  },
  {
    flags: "-p, --port <number>",
    description: "Potr for the HTTP server.",
    errorMessage: null,
    optional: false, // TODO: true
  },
  {
    flags: "-c, --cache <cacheDirPath>",
    description: "Cahce dir path",
    errorMessage: null,
    optional: false, // TODO: true
  },
];

// Command parser
commands.forEach((command) => {
  command.optional
    ? program.option(command.flags, command.description)
    : program.requiredOption(command.flags, command.description);
});

// Error handler
program.configureOutput({
  outputError: (originalError) => {
    let isCustomError = false;

    // Check for custom error
    commands.forEach((command) => {
      if (originalError.includes(command.flags)) {
        isCustomError = true;
        console.error(
          command.errorMessage
            ? command.errorMessage
            : `Please specify requied option: [${command.flags}]`
        );
      }
    });

    // Print original error
    !isCustomError && console.error(originalError);
  },
});

const options = program.parse().opts();

let validHost, validPort, validCachePath;

if (!isValidIpAddress(options.host)) {
  console.error(`Host: [${options.host}] is not valid ip address`);
  process.exit(1);
}
validHost = options.host;

if (!isValidPort(options.port)) {
  console.error(
    `Port: [${options.port}] is not a port. HTTP server port must be between 0 to 65535`
  );
  process.exit(1);
}
validPort = Number(options.port);

const absolutePath = path.join(__dirname, options.cache);
if (!fs.existsSync(absolutePath)) {
  console.error(`Directory ${absolutePath} does not exists, creating...`);
  fs.mkdir(absolutePath, (err) => { if (err) { console.error(err) } else { console.log("Ceated") } })
}
validCachePath = absolutePath;

// Configuration
const serverHost = options.defeults ? "0.0.0.0" : validHost;
const serverPort = options.defeults ? 8080 : validPort;

const server = http.createServer((req, res) => { });
server.listen(serverPort, serverHost);
