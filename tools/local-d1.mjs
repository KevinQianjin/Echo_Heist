// Local preview and regression checks use the same SQL and migrations as the hosted board.
import {DatabaseSync} from "node:sqlite";
import {readdirSync,readFileSync} from "node:fs";
const migrations=new URL("../drizzle/",import.meta.url);

export function openLocalDatabase(){
  const sqlite=new DatabaseSync(":memory:");
  for(const file of readdirSync(migrations).filter(name=>name.endsWith(".sql")).sort()){
    sqlite.exec(readFileSync(new URL(file,migrations),"utf8"));
  }
  return {
    prepare(sql){
      const query=sqlite.prepare(sql);
      return {bind(...values){
        return {run:async()=>query.run(...values),all:()=>({results:query.all(...values)})};
      }};
    },
    async batch(queries){return queries.map(query=>query.all());},
    close(){sqlite.close();}
  };
}
