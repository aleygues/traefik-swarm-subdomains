import express from "express";
import cors from "cors";
import { parse, stringify } from "yaml";
import fs from "fs";

const api = express();

api.use(cors());
api.use(express.json());

const configFile = process.env.CONFIG_FILE || "./config.yaml";

const maxRulesPerRouter = process.env.MAX_RULES_PER_ROUTER
  ? Number(process.env.MAX_RULES_PER_ROUTER)
  : 75;

function escapeRegex(string) {
  return string.replace(/[/\-\\^$*+?.()|[\]{}]/g, "\\$&");
}

function deleteKeyFromExistingRouters(
  key: string,
  routers: { [key: string]: unknown }
) {
  const keys = Object.keys(routers);
  let baseRouter = null;
  for (const existingKey of keys) {
    if (new RegExp(`^${escapeRegex(key)}(-[0-9]+)?$`).test(existingKey)) {
      baseRouter = routers[existingKey];
      delete routers[existingKey];
    }
  }
  return baseRouter;
}

api.put("/routers", (req, res) => {
  try {
    if (!fs.existsSync(configFile)) {
      console.error("config file not found");
      res.status(500).send();
      return;
    }

    const content = fs.readFileSync(configFile).toString("utf-8");
    const json = parse(content);

    const body = req.body as { routers: { [key: string]: string[] } };

    if (!body?.routers || typeof body.routers !== "object") {
      console.error("missing routers");
      return res.status(400).json({
        message: "missing routers",
      });
    }

    const routers = json?.http?.routers;
    if (!routers) {
      return res.status(500).json({
        message: "missing routers on server",
      });
    }

    for (const [key, hosts] of Object.entries(body.routers)) {
      const baseRouter = deleteKeyFromExistingRouters(key, routers);

      if (baseRouter) {
        for (let i = 0; i * maxRulesPerRouter <= hosts.length; i++) {
          const sliceOfHosts = hosts.slice(
            i * maxRulesPerRouter,
            (i + 1) * maxRulesPerRouter
          );
          json.http.routers[
            hosts.length > maxRulesPerRouter ? `${key}-${i + 1}` : key
          ] = {
            ...baseRouter,
            rule: `Host(${sliceOfHosts.map((d) => "`" + d + "`").join(",")})`,
          };
        }
      } else {
        console.error(`missing http rule ${key}`);
      }
    }

    const sortedRouters: { [key: string]: unknown } = {};
    for (const key of Object.keys(routers).sort()) {
      sortedRouters[key] = routers[key];
    }
    json.http.routers = sortedRouters;

    if (json?.http?.routers) {
      fs.writeFileSync(configFile, stringify(json));
      console.log(JSON.stringify(json, null, 4));
      res.status(200).json({ success: true });
    } else {
      console.error(
        `We were about to write something bad ${JSON.stringify(json, null, 4)}`
      );
      res.status(500).send();
    }
  } catch (e: any) {
    console.error(`Got an error: ${e?.message || JSON.stringify(e)}`);
    res.status(500).send();
  }
});

const port = process.env.PORT || 3000;
api.listen(port);

console.log(`🚀 app is running on port ${port}`);

process.on("SIGINT", function () {
  process.exit();
});
