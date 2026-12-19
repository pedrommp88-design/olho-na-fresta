import React from "react";
import { Composition } from "remotion";
import { PisaShort, PISA_FRAMES } from "./videos/pisa/Pisa";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { DumontShort, DUMONT_FRAMES } from "./videos/dumont3d/Dumont";
import { AviaoShort, AVIAO_FRAMES } from "./videos/aviao/Aviao";
import { ZumbiShort, ZUMBI_FRAMES } from "./videos/zumbi/Zumbi";
import { NeblinaShort, NEBLINA_FRAMES } from "./videos/neblina/Neblina";
import { Neblina02Short, NEBLINA02_FRAMES } from "./videos/neblina-p02/Neblina";
import { Neblina03Short, NEBLINA03_FRAMES } from "./videos/neblina-p03/Neblina";
import { Neblina04Short, NEBLINA04_FRAMES } from "./videos/neblina-p04/Neblina";
import { SimboloArte } from "./videos/simbolo/Simbolo";
// Cada desenho novo: copie templates/pisa/ (2D) ou templates/dumont3d/ (3D) para src/videos/<nome>/, renomeie e registre aqui.
export const Root: React.FC = () => (
  <>
    <Composition id="PisaShort" component={PisaShort} durationInFrames={PISA_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Dumont3D" component={DumontShort} durationInFrames={DUMONT_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Aviao" component={AviaoShort} durationInFrames={AVIAO_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Zumbi01" component={ZumbiShort} durationInFrames={ZUMBI_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Neblina01" component={NeblinaShort} durationInFrames={NEBLINA_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Neblina02" component={Neblina02Short} durationInFrames={NEBLINA02_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Neblina03" component={Neblina03Short} durationInFrames={NEBLINA03_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Neblina04" component={Neblina04Short} durationInFrames={NEBLINA04_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="Simbolo" component={SimboloArte} durationInFrames={1} fps={30} width={1024} height={1024} />
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
