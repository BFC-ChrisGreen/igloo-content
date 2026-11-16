using NUnit.Framework;
using UnityEngine;

namespace IglooCore.Tests
{
    public class IglooMathTests
    {
        const float Eps = 1e-4f;

        static void Near(Vector3 expected, Vector3 actual) =>
            Assert.That(Vector3.Distance(expected, actual), Is.LessThan(Eps), $"expected {expected} got {actual}");

        [Test] public void Bearing0IsFront() => Near(Vector3.forward, IglooMath.Direction(0));
        [Test] public void Bearing90IsClockwiseToPlusX() => Near(Vector3.right, IglooMath.Direction(90));
        [Test] public void Bearing180IsBehind() => Near(Vector3.back, IglooMath.Direction(180));
        [Test] public void Elevation90IsUp() => Near(Vector3.up, IglooMath.Direction(37, 90));

        [Test] public void CentreOfEquirectIsFront() => Near(Vector3.forward, IglooMath.UVToDirection(0.5f, 0.5f, 0));
        [Test] public void ThreeQuarterUIs90() => Near(Vector3.right, IglooMath.UVToDirection(0.75f, 0.5f, 0));
        [Test] public void TopOfEquirectIsUp() => Near(Vector3.up, IglooMath.UVToDirection(0.3f, 1f, 0));
        [Test] public void YawMovesTheCentre() => Near(IglooMath.Direction(30), IglooMath.UVToDirection(0.5f, 0.5f, 30));

        [Test]
        public void UVRoundTrip([Values(0.1f, 0.37f, 0.5f, 0.9f)] float u, [Values(0.2f, 0.5f, 0.8f)] float v, [Values(0f, 45f, -120f)] float yaw)
        {
            var uv = IglooMath.DirectionToUV(IglooMath.UVToDirection(u, v, yaw), yaw);
            Assert.That(uv.x, Is.EqualTo(u).Within(Eps));
            Assert.That(uv.y, Is.EqualTo(v).Within(Eps));
        }

        [Test]
        public void PlaceAndBearingAgree([Values(0f, 48f, 158f, 270f, 319f)] float b)
        {
            Assert.That(IglooMath.Bearing(IglooMath.Place(b, 2.5f)), Is.EqualTo(b).Within(1e-3f));
        }

        [Test]
        public void FaceCentreLooksAtOrigin([Values(0f, 90f, 223f)] float b)
        {
            var fwd = IglooMath.FaceCentre(b) * Vector3.forward;
            Near(-IglooMath.Direction(b), fwd);
        }
    }
}
