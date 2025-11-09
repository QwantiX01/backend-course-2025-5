const { program } = require("commander");
const http = require("http");
const fs = require("fs");
const fsp = require("fs").promises;
const path = require("path");
const superagent = require("superagent");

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
    optional: false,
  },
  {
    flags: "-p, --port <number>",
    description: "Potr for the HTTP server.",
    errorMessage: null,
    optional: false,
  },
  {
    flags: "-c, --cache <cacheDirPath>",
    description: "Cahce dir path",
    errorMessage: null,
    optional: false,
  },
];

commands.forEach((command) => {
  command.optional
    ? program.option(command.flags, command.description)
    : program.requiredOption(command.flags, command.description);
});

program.configureOutput({
  outputError: (originalError) => {
    let isCustomError = false;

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
  try {
    fs.mkdirSync(absolutePath);
    console.log("Created");
  } catch (err) {
    console.error(`Could not create directory: ${err.message}`);
    process.exit(1);
  }
}
validCachePath = absolutePath;

const serverHost = options.defeults ? "0.0.0.0" : validHost;
const serverPort = options.defeults ? 8080 : validPort;

const server = http.createServer(async (req, res) => {
  const urlRegex = /^\/(\d{3})$/;
  const match = req.url.match(urlRegex);

  if (!match) {
    res.writeHead(400, { "Content-Type": "text/plain" });
    res.end("Bad Request: URL must be in the format /<code> (e.g., /200)");
    return;
  }

  const code = match[1];
  const filePath = path.join(validCachePath, `${code}.jpeg`);

  switch (req.method) {
    case "GET":
      try {
        const data = await fsp.readFile(filePath);
        res.writeHead(200, { "Content-Type": "image/jpeg" });
        res.end(data);
      } catch (error) {
        if (error.code === "ENOENT") {
          const catUrl = `https://http.cat/${code}`;
          try {
            const response = await superagent
              .get(catUrl)
              .responseType("blob");

            const imageBuffer = response.body;

            await fsp.writeFile(filePath, imageBuffer);

            res.writeHead(200, { "Content-Type": "image/jpeg" });
            res.end(imageBuffer);
          } catch (catError) {
            console.error(
              `http.cat fetch error for ${catUrl}:`,
              catError.message
            );
            res.writeHead(404, { "Content-Type": "text/plain" });
            res.end("Not Found");
          }
        } else {
          console.error("GET Error:", error);
          res.writeHead(500, { "Content-Type": "text/plain" });
          res.end("Internal Server Error");
        }
      }
      break;

    case "PUT":
      const chunks = [];
      req.on("data", (chunk) => {
        chunks.push(chunk);
      });
      req.on("end", async () => {
        try {
          const data = Buffer.concat(chunks);
          await fsp.writeFile(filePath, data);
          res.writeHead(201, { "Content-Type": "text/plain" });
          res.end("Created");
        } catch (error) {
          console.error("PUT Error:", error);
          res.writeHead(500, { "Content-Type": "text/plain" });
          res.end("Internal Server Error");
        }
      });
      req.on("error", (err) => {
        console.error("Request Error:", err);
        res.writeHead(400, { "Content-Type": "text/plain" });
        res.end("Bad Request");
      });
      break;

    case "DELETE":
      try {
        await fsp.unlink(filePath);
        res.writeHead(200, { "Content-Type": "text/plain" });
        res.end("OK");
      } catch (error) {
        if (error.code === "ENOENT") {
          res.writeHead(404, { "Content-Type": "text/plain" });
          res.end("Not Found");
        } else {
          console.error("DELETE Error:", error);
          res.writeHead(500, { "Content-Type": "text/plain" });
          res.end("Internal Server Error");
        }
      }
      break;

    default:
      res.writeHead(405, { "Content-Type": "text/plain" });
      res.end("Method Not Allowed");
      break;
  }
});

server.listen(serverPort, serverHost, () => {
  console.log(`Server started on http://${serverHost}:${serverPort}`);
  console.log(`Cache directory: ${validCachePath}`);
});
