const express = require("express");
const cors = require("cors");
const { parse, stringify } = require("yaml");
const fs = require("fs");

const api = express();

api.use(cors());
api.use(express.json());

const configFile = process.env.CONFIG_FILE || "./config.yaml";

api.put("/routers", (req, res) => {
  if (!fs.existsSync(configFile)) {
    console.error("config file not found");
    res.status(500).send();
    return;
  }

  const content = fs.readFileSync(configFile).toString("utf-8");
  const json = parse(content);

  if (!req.body.routers || typeof req.body.routers !== "object") {
    console.error("missing routers");
    res.status(500).send();
    return;
  }

  for (const [key, hosts] of Object.entries(req.body.routers)) {
    if (json?.http?.routers && json.http.routers[key]) {
      json.http.routers[key].rule = `Host(${hosts
        //.map((d) => `\\"${d}\\"`)
        .map((d) => "`" + d + "`")
        .join(",")})`;
    } else {
      console.error(`missing http rule ${key}`);
    }
  }

  fs.writeFileSync(configFile, stringify(json));

  console.log(json);
  res.status(200).json({ success: true });
});

api.listen(process.env.PORT || 3000);

process.on("SIGINT", function () {
  process.exit();
});
