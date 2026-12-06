import Canvas from "@/components/editor/Canvas";
import PhotoLibrary from "@/components/editor/PhotoLibrary";
import TextPanel from "@/components/editor/TextPanel";
import ProjectGate from "@/components/editor/ProjectGate";

export default function Page() {
  return (
    <ProjectGate>
      <div className="flex h-dvh overflow-hidden">
        <div className="flex-1 min-w-0 min-h-0">
          <Canvas />
        </div>
        <aside className="flex flex-col w-72 min-h-0 border-l border-gray-200">
          <TextPanel />
          <PhotoLibrary />
        </aside>
      </div>
    </ProjectGate>
  );
}
